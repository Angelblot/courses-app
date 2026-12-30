"""Réduit la police Hugeicons gratuite aux icônes d'icones.txt.

Écrit assets/fonts/Hugeicons.ttf et lib/glyphes.ts ; avec --svg, un SVG par icône
pour l'extension iOS. fontTools et brotli vivent dans un environnement temporaire :

    python3 -m venv <tmp>/venv && <tmp>/venv/bin/pip install fonttools brotli
    curl -o <tmp>/icons.css https://use.hugeicons.com/font/icons.css
    curl -o <tmp>/hgi.woff2 https://use.hugeicons.com/font/hgi-stroke-rounded.woff2
    <tmp>/venv/bin/python scripts/icones.py <tmp>/hgi.woff2 <tmp>/icons.css [--svg <dossier>]
"""

import argparse
import re
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

MOBILE = Path(__file__).resolve().parent.parent
LISTE = Path(__file__).with_name("icones.txt")


def lire_liste(css: str) -> dict[str, int]:
    """Associe chaque nom d'icones.txt au point de code trouvé dans la feuille de style."""
    codes = {
        nom: int(code, 16)
        for nom, code in re.findall(r'\.(hgi-[a-z0-9-]+)::before\s*\{\s*content:\s*"\\([0-9a-f]+)"', css)
    }
    icones: dict[str, int] = {}
    for ligne in LISTE.read_text(encoding="utf-8").splitlines():
        if not ligne.strip() or ligne.startswith("#"):
            continue
        nom, source = ligne.strip().split("=")
        if not re.fullmatch(r"[a-z]+", nom) or nom in icones:
            raise SystemExit(f"Nom invalide ou répété : {nom}")
        if source not in codes:
            raise SystemExit(f"Absente de la feuille de style Hugeicons : {source}")
        icones[nom] = codes[source]
    return icones


def ecrire_svg(police: TTFont, icones: dict[str, int], dossier: Path) -> None:
    """Écrit un SVG teintable par icône : un seul tracé noir sur fond transparent."""
    dossier.mkdir(parents=True, exist_ok=True)
    glyphes, cmap, haut = police.getGlyphSet(), police.getBestCmap(), police["hhea"].ascent
    for nom, code in icones.items():
        glyphe = glyphes[cmap[code]]
        stylo = SVGPathPen(glyphes, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
        # Une police compte vers le haut, un SVG vers le bas.
        glyphe.draw(TransformPen(stylo, (1, 0, 0, -1, 0, haut)))
        cote = haut - police["hhea"].descent
        (dossier / f"{nom}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 {glyphe.width} {cote}">'
            f'<path fill="#000" d="{stylo.getCommands()}"/></svg>\n',
            encoding="utf-8",
        )


def main() -> None:
    """Lit la police et la feuille de style, puis écrit les fichiers de l'app."""
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("police", type=Path)
    args.add_argument("css", type=Path)
    args.add_argument("--svg", type=Path)
    a = args.parse_args()

    icones = lire_liste(a.css.read_text(encoding="utf-8"))
    # Sans date de modification, la même liste donne toujours le même fichier.
    police = TTFont(a.police, recalcTimestamp=False)
    absents = [nom for nom, code in icones.items() if code not in police.getBestCmap()]
    if absents:
        raise SystemExit(f"Sans dessin dans la police : {', '.join(absents)}")

    options = Options(layout_features=[], name_IDs=["*"], notdef_outline=True, recalc_timestamp=False)
    reduite = Subsetter(options)
    reduite.populate(unicodes=icones.values())
    reduite.subset(police)
    police.flavor = None
    for identifiant, texte in {1: "Hugeicons", 4: "Hugeicons", 6: "Hugeicons", 13: "MIT License, Copyright (c) 2024 Halal Labs"}.items():
        police["name"].setName(texte, identifiant, 3, 1, 0x409)
        police["name"].setName(texte, identifiant, 1, 0, 0)
    police.save(MOBILE / "assets/fonts/Hugeicons.ttf")

    lignes = "".join(f"  {nom}: '\\u{{{code:x}}}',\n" for nom, code in icones.items())
    (MOBILE / "lib/glyphes.ts").write_text(
        "// Généré par scripts/icones.py depuis scripts/icones.txt : ne pas modifier à la main.\n"
        f"export const GLYPHES = {{\n{lignes}}} as const;\n\nexport type NomIcone = keyof typeof GLYPHES;\n",
        encoding="utf-8",
    )
    if a.svg:
        ecrire_svg(police, icones, a.svg)
    print(f"{len(icones)} icônes")


if __name__ == "__main__":
    main()
