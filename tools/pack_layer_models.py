#!/usr/bin/env python3
"""Rigenera i modelli di Layer-inator in assets/layer-inator/.

Serve solo a chi aggiorna i modelli: il sito e i test non lo eseguono.
Richiede `pip install onnx numpy` e i file ONNX originali:

  https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx
  https://github.com/isl-org/MiDaS/releases/download/v2_1/model-small.onnx
  https://github.com/CVHub520/X-AnyLabeling/releases/download/v0.2.0/mobile_sam.encoder.onnx
  https://raw.githubusercontent.com/akbartus/MobileSAM-in-the-Browser/main/models/mobilesam.decoder.onnx

Vengono ridotti soltanto i pesi di convoluzioni e matrici (float16 o int8 per canale);
il calcolo resta in float32. L'uscita è uno script con il modello in base64,
caricabile con un tag <script> anche quando la pagina è aperta da file://.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
from pathlib import Path

import numpy as np
import onnx
import onnx.shape_inference
import onnx.utils
from onnx import TensorProto, helper, numpy_helper, version_converter

SOURCES = {
    "subject": ("u2netp.onnx", "float16", "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"),
    "depth": ("model-small.onnx", "int8", "2d8c6cb8f415229daf1eb041024208e2608c9f98e17c81cc7c6ecb449c56fd58"),
    "encoder": ("mobile_sam.encoder.onnx", "int8", "2961df55d9092ef6a804796b02a744923797772893fa3de2ad5d9fa26685fd21"),
    "decoder": ("mobilesam.decoder.onnx", "int8", "b0735abf07c7affddf20fffc3ce750f44af387ee6a7323880e909389ed15d279"),
}
# Il decoder originale restituisce una sola maschera: servono tutte e quattro,
# a bassa risoluzione, con il punteggio di ciascuna.
DECODER_INPUTS = ["image_embeddings", "point_coords", "point_labels", "mask_input", "has_mask_input"]
DECODER_OUTPUTS = ["/Reshape_5_output_0", "/iou_prediction_head/layers.2/Gemm_output_0"]


def pack(source: Path, mode: str) -> bytes:
    model = onnx.load(str(source))
    if source.name == SOURCES["decoder"][0]:
        model = onnx.utils.Extractor(onnx.shape_inference.infer_shapes(model)).extract_model(DECODER_INPUTS, DECODER_OUTPUTS)
    if model.opset_import[0].version < 13:
        model = version_converter.convert_version(model, 13)
    graph = model.graph
    uses: dict[str, list[tuple[str, int]]] = {}
    for node in graph.node:
        for index, name in enumerate(node.input):
            uses.setdefault(name, []).append((node.op_type, index))

    tensors, decoders = [], []
    initializer_names = {tensor.name for tensor in graph.initializer}
    for tensor in graph.initializer:
        use = uses.get(tensor.name)
        if not use:
            continue
        values = numpy_helper.to_array(tensor)
        operators = {op for op, index in use if index == 1}
        is_kernel = values.dtype == np.float32 and len(operators) == 1 and len(use) == 1 and (
            (operators == {"Conv"} and values.ndim == 4)
            or (operators <= {"MatMul", "Gemm"} and values.ndim == 2))
        if not is_kernel or values.size < 1024:
            tensors.append(tensor)
        elif mode == "float16":
            tensors.append(numpy_helper.from_array(values.astype(np.float16), tensor.name + "_h"))
            decoders.append(helper.make_node("Cast", [tensor.name + "_h"], [tensor.name], to=TensorProto.FLOAT))
        else:
            axis = 1 if operators == {"MatMul"} else 0
            others = tuple(index for index in range(values.ndim) if index != axis)
            peak = np.abs(values).max(axis=others, keepdims=True)
            scale = np.maximum(peak / 127, 1e-12).astype(np.float32)
            quantized = np.clip(np.round(values / scale), -127, 127).astype(np.int8)
            tensors.append(numpy_helper.from_array(quantized, tensor.name + "_q"))
            tensors.append(numpy_helper.from_array(scale.reshape(-1), tensor.name + "_s"))
            decoders.append(helper.make_node(
                "DequantizeLinear", [tensor.name + "_q", tensor.name + "_s"], [tensor.name], axis=axis))

    inputs = [value for value in graph.input if value.name not in initializer_names]
    nodes = decoders + list(graph.node)
    for field, values in ((graph.initializer, tensors), (graph.input, inputs), (graph.node, nodes)):
        copied = list(values)
        del field[:]
        field.extend(copied)
    del graph.value_info[:]
    for node in graph.node:
        node.doc_string = ""
    onnx.checker.check_model(model)
    return model.SerializeToString()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source_dir", type=Path, help="Cartella con i file ONNX originali")
    parser.add_argument("--output-dir", type=Path,
                        default=Path(__file__).resolve().parents[1] / "assets" / "layer-inator")
    args = parser.parse_args()
    args.output_dir.mkdir(parents=True, exist_ok=True)
    for name, (filename, mode, expected) in SOURCES.items():
        source = args.source_dir / filename
        digest = hashlib.sha256(source.read_bytes()).hexdigest()
        if digest != expected:
            raise SystemExit(f"{filename}: SHA-256 inatteso {digest}")
        data = pack(source, mode)
        text = base64.b64encode(data).decode("ascii")
        target = args.output_dir / f"model-{name}.js"
        target.write_text(
            f'(self.LAYER_INATOR_MODELS=self.LAYER_INATOR_MODELS||{{}}).{name}="{text}";\n', encoding="ascii")
        print(f"{target.name}: ONNX {len(data):,} byte, script {target.stat().st_size:,} byte")


if __name__ == "__main__":
    main()
