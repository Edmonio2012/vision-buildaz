#!/usr/bin/env python3
"""Crop the supplied browser screenshots and compose Contact QA comparisons."""

from __future__ import annotations

import json
import os
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


QA_ROOT = Path(__file__).resolve().parent
REFERENCE_TOP = Path(
    os.environ.get(
        "CONTACT_REFERENCE_TOP",
        "/home/edmon/Pictures/Screenshots/Screenshot from 2026-09-27 18-01-49.png",
    )
)
REFERENCE_BOTTOM = Path(
    os.environ.get(
        "CONTACT_REFERENCE_BOTTOM",
        "/home/edmon/Pictures/Screenshots/Screenshot from 2026-09-27 18-01-50.png",
    )
)

# Browser screenshot coordinates: Ubuntu dock occupies x=0..65 and browser
# chrome occupies y=0..118. The scrollbar begins to the right of x=1904.
CONTENT_CROP = (66, 119, 1905, 1080)
FOCUS_CROP = (250, 0, 1480, 961)
BACKGROUND = (242, 242, 239)
LABEL_BACKGROUND = (24, 36, 68)
LABEL_FOREGROUND = (255, 255, 255)
GUTTER = 16
LABEL_HEIGHT = 44
BOTTOM_PADDING = 12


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


def crop_reference(source: Path, output: Path) -> Image.Image:
    if not source.exists():
        raise FileNotFoundError(f"Missing supplied Contact screenshot: {source}")
    with Image.open(source) as image_file:
        image = image_file.convert("RGB")
        if image.size != (1920, 1080):
            raise ValueError(
                f"Expected 1920x1080 Contact reference, got {image.size}: {source}"
            )
        content = image.crop(CONTENT_CROP)
    content.save(output, "PNG", optimize=True)
    return content


def compose(
    *,
    name: str,
    label: str,
    reference: Image.Image,
    implementation_path: Path,
    column_width: int,
    focus_crop: tuple[int, int, int, int] | None = None,
) -> dict[str, object]:
    if not implementation_path.exists():
        raise FileNotFoundError(f"Missing Contact implementation capture: {implementation_path}")
    with Image.open(implementation_path) as implementation_file:
        implementation = implementation_file.convert("RGB")

    source = reference.copy()
    if focus_crop:
        source = source.crop(focus_crop)
        implementation = implementation.crop(focus_crop)

    source = resize_to_width(source, column_width)
    implementation = resize_to_width(implementation, column_width)
    content_height = max(source.height, implementation.height)
    canvas_width = column_width * 2 + GUTTER
    canvas_height = LABEL_HEIGHT + content_height + BOTTOM_PADDING
    canvas = Image.new("RGB", (canvas_width, canvas_height), BACKGROUND)
    draw = ImageDraw.Draw(canvas)
    font = load_font(15)

    draw.rectangle((0, 0, column_width, LABEL_HEIGHT), fill=LABEL_BACKGROUND)
    draw.rectangle(
        (column_width + GUTTER, 0, canvas_width, LABEL_HEIGHT),
        fill=LABEL_BACKGROUND,
    )
    centered_label(draw, 0, column_width, f"REFERENCE · {label}", font)
    centered_label(
        draw,
        column_width + GUTTER,
        column_width,
        f"IMPLEMENTATION · {label}",
        font,
    )
    canvas.paste(source, (0, LABEL_HEIGHT))
    canvas.paste(implementation, (column_width + GUTTER, LABEL_HEIGHT))

    output_path = QA_ROOT / name
    canvas.save(output_path, "JPEG", quality=94, subsampling=0, optimize=True)
    return {
        "output": output_path.name,
        "label": label,
        "size": list(canvas.size),
        "referenceRenderedSize": list(source.size),
        "implementationRenderedSize": list(implementation.size),
        "focusCrop": list(focus_crop) if focus_crop else None,
    }


def main() -> None:
    top_crop_path = QA_ROOT / "contact-reference-desktop-top-content.png"
    bottom_crop_path = QA_ROOT / "contact-reference-desktop-bottom-content.png"
    top = crop_reference(REFERENCE_TOP, top_crop_path)
    bottom = crop_reference(REFERENCE_BOTTOM, bottom_crop_path)

    desktop_prefix = "contact-implementation-desktop-1839x961"
    results = [
        compose(
            name="contact-comparison-desktop-top.jpg",
            label="DESKTOP · GOLD STRIP / HERO / CONTACT INTRO",
            reference=top,
            implementation_path=QA_ROOT / f"{desktop_prefix}-reference-top.png",
            column_width=920,
        ),
        compose(
            name="contact-comparison-desktop-bottom.jpg",
            label="DESKTOP · CONTACT FORM / CTAS / FOOTER",
            reference=bottom,
            implementation_path=QA_ROOT / f"{desktop_prefix}-bottom.png",
            column_width=920,
        ),
        compose(
            name="contact-comparison-desktop-top-focus.jpg",
            label="DESKTOP · TOP · CENTRAL DESIGN AREA",
            reference=top,
            implementation_path=QA_ROOT / f"{desktop_prefix}-reference-top.png",
            column_width=720,
            focus_crop=FOCUS_CROP,
        ),
        compose(
            name="contact-comparison-desktop-bottom-focus.jpg",
            label="DESKTOP · BOTTOM · CENTRAL DESIGN AREA",
            reference=bottom,
            implementation_path=QA_ROOT / f"{desktop_prefix}-bottom.png",
            column_width=720,
            focus_crop=FOCUS_CROP,
        ),
    ]
    print(
        json.dumps(
            {
                "referenceViewport": [1839, 961],
                "sourceCrop": list(CONTENT_CROP),
                "sourceFiles": {
                    "top": str(REFERENCE_TOP),
                    "bottom": str(REFERENCE_BOTTOM),
                },
                "croppedReferenceFiles": {
                    "top": top_crop_path.name,
                    "bottom": bottom_crop_path.name,
                },
                "comparisons": results,
                "note": "The live-source chat widget is retained in the raw comparison and excluded from the central focus crop.",
            }
        )
    )


if __name__ == "__main__":
    main()
