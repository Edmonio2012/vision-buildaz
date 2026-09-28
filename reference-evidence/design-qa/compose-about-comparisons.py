#!/usr/bin/env python3
"""Compose live-reference and local-implementation About screenshots side by side."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


QA_ROOT = Path(__file__).resolve().parent
REFERENCE_ROOT = QA_ROOT.parent / "visionbuildaz-about-live-2026-09-26"
BACKGROUND = (242, 242, 239)
LABEL_BACKGROUND = (24, 36, 68)
LABEL_FOREGROUND = (255, 255, 255)
GUTTER = 16
LABEL_HEIGHT = 44
BOTTOM_PADDING = 12

COMPARISONS = (
    {
        "name": "about-comparison-desktop-top.jpg",
        "reference": REFERENCE_ROOT / "desktop-1440x900-viewport-top.png",
        "implementation": QA_ROOT
        / "about-implementation-desktop-1440x900-viewport-top.png",
        "column_width": 720,
    },
    {
        "name": "about-comparison-desktop-full.jpg",
        "reference": REFERENCE_ROOT / "desktop-1440x900-full-page.png",
        "implementation": QA_ROOT
        / "about-implementation-desktop-1440x900-full-page.png",
        "column_width": 720,
    },
    {
        "name": "about-comparison-mobile-top.jpg",
        "reference": REFERENCE_ROOT / "mobile-390x844-viewport-top.png",
        "implementation": QA_ROOT
        / "about-implementation-mobile-390x844-viewport-top.png",
        "column_width": 390,
    },
    {
        "name": "about-comparison-mobile-full.jpg",
        "reference": REFERENCE_ROOT / "mobile-390x844-full-page.png",
        "implementation": QA_ROOT
        / "about-implementation-mobile-390x844-full-page.png",
        "column_width": 390,
    },
)


def load_font(size: int) -> ImageFont.ImageFont:
    candidates = (
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf"),
    )
    for candidate in candidates:
        if candidate.exists():
            return ImageFont.truetype(str(candidate), size)
    return ImageFont.load_default()


def resize_to_width(image: Image.Image, width: int) -> Image.Image:
    height = round(image.height * width / image.width)
    return image.resize((width, height), Image.Resampling.LANCZOS)


def centered_label(
    draw: ImageDraw.ImageDraw,
    x: int,
    width: int,
    label: str,
    font: ImageFont.ImageFont,
) -> None:
    bounds = draw.textbbox((0, 0), label, font=font)
    text_width = bounds[2] - bounds[0]
    text_height = bounds[3] - bounds[1]
    draw.text(
        (x + (width - text_width) / 2, (LABEL_HEIGHT - text_height) / 2 - bounds[1]),
        label,
        fill=LABEL_FOREGROUND,
        font=font,
    )


def compose(item: dict[str, object]) -> dict[str, object]:
    reference_path = Path(item["reference"])
    implementation_path = Path(item["implementation"])
    output_path = QA_ROOT / str(item["name"])
    column_width = int(item["column_width"])

    missing = [
        str(path)
        for path in (reference_path, implementation_path)
        if not path.exists()
    ]
    if missing:
        raise FileNotFoundError("Missing comparison input(s): " + ", ".join(missing))

    with Image.open(reference_path) as source_file:
        source = resize_to_width(source_file.convert("RGB"), column_width)
    with Image.open(implementation_path) as implementation_file:
        implementation = resize_to_width(
            implementation_file.convert("RGB"), column_width
        )

    content_height = max(source.height, implementation.height)
    canvas_width = column_width * 2 + GUTTER
    canvas_height = LABEL_HEIGHT + content_height + BOTTOM_PADDING
    canvas = Image.new("RGB", (canvas_width, canvas_height), BACKGROUND)
    draw = ImageDraw.Draw(canvas)
    font = load_font(17)

    draw.rectangle((0, 0, column_width, LABEL_HEIGHT), fill=LABEL_BACKGROUND)
    draw.rectangle(
        (column_width + GUTTER, 0, canvas_width, LABEL_HEIGHT),
        fill=LABEL_BACKGROUND,
    )
    centered_label(draw, 0, column_width, "REFERENCE", font)
    centered_label(
        draw, column_width + GUTTER, column_width, "IMPLEMENTATION", font
    )

    canvas.paste(source, (0, LABEL_HEIGHT))
    canvas.paste(implementation, (column_width + GUTTER, LABEL_HEIGHT))
    canvas.save(output_path, "JPEG", quality=94, subsampling=0, optimize=True)

    return {
        "output": output_path.name,
        "size": list(canvas.size),
        "reference": {
            "file": str(reference_path.relative_to(QA_ROOT.parent.parent)),
            "renderedSize": list(source.size),
        },
        "implementation": {
            "file": implementation_path.name,
            "renderedSize": list(implementation.size),
        },
    }


def main() -> None:
    results = [compose(item) for item in COMPARISONS]
    print(json.dumps(results))


if __name__ == "__main__":
    main()
