#!/usr/bin/env python3
"""Create a deterministic, non-dithered composition map from a raster image."""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import platform
import sys
from pathlib import Path

try:
    from PIL import Image, ImageColor, ImageFilter, ImageOps, __version__ as pillow_version
except ImportError as exc:  # pragma: no cover
    raise SystemExit("Pillow is required. Install it with: python3 -m pip install Pillow") from exc


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Build a clean palette-based composition map for controlled redraw."
    )
    parser.add_argument("input", type=Path, help="Source raster image")
    parser.add_argument("output", type=Path, help="Output PNG composition map")
    parser.add_argument(
        "--mode",
        choices=("quantized", "gaussian"),
        default="quantized",
        help=(
            "Reference type: non-dithered palette map or blurred low-frequency RGB "
            "reference (default: quantized)"
        ),
    )
    parser.add_argument("--colors", type=int, default=30, help="Palette size, 2-256 (default: 30)")
    blur_group = parser.add_mutually_exclusive_group()
    blur_group.add_argument(
        "--blur-radius",
        type=float,
        default=None,
        help="Fixed pre-quantization Gaussian blur radius (default: 0.8)",
    )
    blur_group.add_argument(
        "--blur-long-edge-ratio",
        type=float,
        help=(
            "Set blur radius as this fraction of the working image long edge; "
            "mutually exclusive with --blur-radius"
        ),
    )
    parser.add_argument(
        "--max-side",
        type=int,
        default=0,
        help="Resize map so its long edge is at most this value; default 0 keeps source size",
    )
    parser.add_argument(
        "--background",
        default="#ffffff",
        help="Background used to flatten transparency (default: #ffffff)",
    )
    parser.add_argument("--manifest", type=Path, help="Optional JSON manifest path")
    parser.add_argument(
        "--include-absolute-paths",
        action="store_true",
        help="Include absolute local paths in the JSON manifest; defaults to filenames only",
    )
    parser.add_argument("--overwrite", action="store_true", help="Replace existing output files")
    return parser.parse_args()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def manifest_path_value(path: Path, include_absolute_paths: bool) -> str:
    return str(path.resolve()) if include_absolute_paths else path.name


def flatten_to_rgb(image: Image.Image, background: str) -> tuple[Image.Image, bool]:
    has_alpha = image.mode in {"RGBA", "LA"} or "transparency" in image.info
    if not has_alpha:
        return image.convert("RGB"), False

    rgba = image.convert("RGBA")
    color = ImageColor.getrgb(background)
    base = Image.new("RGBA", rgba.size, color + (255,))
    base.alpha_composite(rgba)
    return base.convert("RGB"), True


def resize_long_edge(image: Image.Image, max_side: int) -> Image.Image:
    if max_side <= 0 or max(image.size) <= max_side:
        return image
    scale = max_side / max(image.size)
    size = (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
    resampling = getattr(Image, "Resampling", Image)
    return image.resize(size, resampling.LANCZOS)


def palette_summary(image: Image.Image, limit: int = 16) -> tuple[int, list[dict[str, object]]]:
    colors = image.getcolors(maxcolors=256)
    if colors is None:
        return 0, []
    total = image.width * image.height
    ordered = sorted(colors, key=lambda item: item[0], reverse=True)
    summary = [
        {
            "hex": "#{:02x}{:02x}{:02x}".format(*rgb),
            "pixels": count,
            "share": round(count / total, 6),
        }
        for count, rgb in ordered[:limit]
    ]
    return len(colors), summary


def main() -> int:
    args = parse_args()
    if not 2 <= args.colors <= 256:
        raise SystemExit("--colors must be between 2 and 256")
    if args.blur_radius is not None and (
        not math.isfinite(args.blur_radius) or args.blur_radius < 0
    ):
        raise SystemExit("--blur-radius must be non-negative")
    if args.blur_long_edge_ratio is not None and (
        not math.isfinite(args.blur_long_edge_ratio) or args.blur_long_edge_ratio < 0
    ):
        raise SystemExit("--blur-long-edge-ratio must be non-negative")
    if args.mode == "gaussian":
        explicit_blur = (
            args.blur_radius
            if args.blur_radius is not None
            else args.blur_long_edge_ratio
        )
        if explicit_blur is None or explicit_blur <= 0:
            raise SystemExit(
                "--mode gaussian requires an explicit positive --blur-radius or "
                "--blur-long-edge-ratio"
            )
    if args.max_side < 0:
        raise SystemExit("--max-side must be non-negative")
    if not args.input.is_file():
        raise SystemExit(f"Input file does not exist: {args.input}")
    if args.output.suffix.lower() != ".png":
        raise SystemExit("Composition map output must use a .png extension")
    if args.input.resolve() == args.output.resolve():
        raise SystemExit("Output must not overwrite the source image")
    try:
        ImageColor.getrgb(args.background)
    except ValueError as exc:
        raise SystemExit(f"Invalid --background color: {args.background}") from exc

    args.output.parent.mkdir(parents=True, exist_ok=True)
    manifest_path = args.manifest or args.output.with_suffix(args.output.suffix + ".json")
    resolved_input = args.input.resolve()
    resolved_output = args.output.resolve()
    resolved_manifest = manifest_path.resolve()
    if resolved_manifest in {resolved_input, resolved_output}:
        raise SystemExit("Manifest path must differ from the source image and composition map")
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    if not args.overwrite and (args.output.exists() or manifest_path.exists()):
        raise SystemExit("Output already exists; choose another path or pass --overwrite")
    manifest_path.parent.mkdir(parents=True, exist_ok=True)

    try:
        with Image.open(args.input) as opened:
            frame_count = getattr(opened, "n_frames", 1)
            if frame_count != 1:
                raise ValueError(f"Animated or multi-frame images are not supported (frames: {frame_count})")
            icc_profile = opened.info.get("icc_profile")
            source_format = opened.format
            image = ImageOps.exif_transpose(opened)
            source_size = image.size
            image, had_alpha = flatten_to_rgb(image, args.background)
    except Exception as exc:
        raise SystemExit(f"Unable to read source image: {exc}") from exc

    image = resize_long_edge(image, args.max_side)
    working_size = image.size
    if args.blur_long_edge_ratio is not None:
        effective_blur_radius = args.blur_long_edge_ratio * max(working_size)
        blur_mode = "long_edge_ratio"
    else:
        effective_blur_radius = 0.8 if args.blur_radius is None else args.blur_radius
        blur_mode = "fixed_radius"
    if effective_blur_radius:
        image = image.filter(ImageFilter.GaussianBlur(effective_blur_radius))

    if args.mode == "quantized":
        quantize_method = getattr(Image, "Quantize", Image).MEDIANCUT
        dither_none = getattr(Image, "Dither", Image).NONE
        indexed = image.quantize(colors=args.colors, method=quantize_method, dither=dither_none)
        composition_map = indexed.convert("RGB")
    else:
        composition_map = image.convert("RGB")

    save_options: dict[str, object] = {"format": "PNG", "optimize": True}
    if icc_profile:
        save_options["icc_profile"] = icc_profile
    composition_map.save(args.output, **save_options)

    colors_used, top_colors = (
        palette_summary(composition_map) if args.mode == "quantized" else (None, None)
    )
    map_details: dict[str, object] = {
        "path": manifest_path_value(args.output, args.include_absolute_paths),
        "sha256": sha256_file(args.output),
        "width": composition_map.width,
        "height": composition_map.height,
        "mode": args.mode,
        "reference_type": (
            "quantized_composition_map"
            if args.mode == "quantized"
            else "gaussian_low_frequency_reference"
        ),
        # Retained for manifest consumers written against schema version 1.
        "blur_radius": effective_blur_radius,
        "blur": {
            "mode": blur_mode,
            "requested_radius": args.blur_radius,
            "requested_long_edge_ratio": args.blur_long_edge_ratio,
            "effective_radius": effective_blur_radius,
            "working_long_edge": max(working_size),
        },
        "working_scale": {
            "max_side_requested": args.max_side,
            "width": working_size[0],
            "height": working_size[1],
            "long_edge": max(working_size),
            "scale_from_source": round(max(working_size) / max(source_size), 10),
        },
        "background": args.background,
    }
    if args.mode == "quantized":
        map_details.update(
            {
                "colors_requested": args.colors,
                "colors_used": colors_used,
                "dither": "none",
                "top_colors": top_colors,
            }
        )
    manifest = {
        "schema_version": 2,
        "runtime": {
            "python": platform.python_version(),
            "pillow": pillow_version,
        },
        "source": {
            "path": manifest_path_value(args.input, args.include_absolute_paths),
            "sha256": sha256_file(args.input),
            "bytes": args.input.stat().st_size,
            "format": source_format,
            "width": source_size[0],
            "height": source_size[1],
            "had_alpha": had_alpha,
        },
        "composition_map": map_details,
        "warning": "The composition map is a spatial reference, not a quality score or final image.",
    }
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        json.dumps(
            {
                "output": str(args.output),
                "manifest": str(manifest_path),
                "mode": args.mode,
                "size": list(composition_map.size),
                "colors_used": colors_used,
            },
            ensure_ascii=False,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
