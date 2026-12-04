"""Build a Teams package from an explicit public HTTPS origin."""

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZIP_DEFLATED, ZipFile


HERE = Path(__file__).resolve().parent
NAMES = {"manifest.json", "color.png", "outline.png"}
STAGE_PERMISSION = {"name": "MeetingStage.Write.Chat", "type": "Delegated"}


def public_origin(value):
    url = urlsplit(value)
    if (
        url.scheme != "https"
        or not url.hostname
        or not re.fullmatch(r"(?:[a-z0-9-]+\.)+[a-z]{2,}", url.hostname)
        or url.hostname.endswith((".localhost", ".local"))
        or url.username
        or url.password
        or url.port is not None
        or url.path not in ("", "/")
        or url.query
        or url.fragment
    ):
        raise ValueError("Indiquez une origine HTTPS publique sous la forme https://quizflow.example.org.")
    return f"https://{url.hostname}", url.hostname


def validate(package, origin, host, schema=None):
    with ZipFile(package) as archive:
        if set(archive.namelist()) != NAMES or len(archive.namelist()) != len(NAMES):
            raise ValueError("Le ZIP doit contenir le manifeste et les deux icônes à sa racine.")
        if archive.testzip() is not None:
            raise ValueError("Le ZIP est corrompu.")
        manifest = json.loads(archive.read("manifest.json"))
        for icon, size in (("color.png", 192), ("outline.png", 32)):
            data = archive.read(icon)
            if data[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR":
                raise ValueError(f"{icon} est invalide.")
            if [int.from_bytes(data[start : start + 4], "big") for start in (16, 20)] != [size, size]:
                raise ValueError(f"{icon} doit mesurer {size} × {size} pixels.")
        if "{{" in json.dumps(manifest):
            raise ValueError("Le manifeste contient un paramètre sans valeur.")
        if manifest["validDomains"] != [host]:
            raise ValueError("Le domaine Teams doit correspondre à l’origine HTTPS.")
        if manifest["developer"]["privacyUrl"] != origin + "/teams/privacy":
            raise ValueError("L’URL de confidentialité doit pointer vers la page Teams du serveur QuizFlow.")
        if manifest["developer"]["termsOfUseUrl"] != origin + "/teams/terms":
            raise ValueError("L’URL des conditions doit pointer vers la page Teams du serveur QuizFlow.")
        tab = manifest["configurableTabs"][0]
        if tab["configurationUrl"] != origin + "/teams/config":
            raise ValueError("L’onglet doit utiliser la route de configuration Teams.")
        if tab["scopes"] != ["groupChat"] or not {"meetingSidePanel", "meetingStage"} <= set(tab["context"]):
            raise ValueError("Le panneau et la scène doivent être autorisés dans une réunion Teams.")
        if manifest["meetingExtensionDefinition"]["supportsCustomShareToStage"] is not True:
            raise ValueError("Le manifeste doit activer le bouton de partage QuizFlow.")
        if manifest["authorization"]["permissions"]["resourceSpecific"] != [STAGE_PERMISSION]:
            raise ValueError("La permission déléguée MeetingStage.Write.Chat est requise pour ce lot.")
        if schema:
            try:
                import jsonschema
            except ImportError as error:
                raise ValueError("Installez jsonschema pour valider avec le schéma Microsoft.") from error
            jsonschema.validate(manifest, json.loads(schema.read_text(encoding="utf-8-sig")))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin")
    parser.add_argument("--output", type=Path, default=HERE.parent / "out" / "quizflow-teams.zip")
    parser.add_argument("--schema", type=Path, help="Copie officielle du schéma JSON Teams")
    parser.add_argument("--check", action="store_true", help="Vérifie un ZIP existant")
    args = parser.parse_args()
    try:
        origin, host = public_origin(args.origin)
        if not args.check:
            template = (HERE / "manifest.template.json").read_text(encoding="utf-8")
            manifest = template.replace("{{ORIGIN}}", origin).replace("{{HOST}}", host)
            args.output.parent.mkdir(parents=True, exist_ok=True)
            with ZipFile(args.output, "w", compression=ZIP_DEFLATED) as archive:
                archive.writestr("manifest.json", manifest)
                for icon in sorted(NAMES - {"manifest.json"}):
                    archive.write(HERE / icon, icon)
        validate(args.output, origin, host, args.schema)
    except (KeyError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(f"Paquet vérifié : {args.output}")


if __name__ == "__main__":
    main()
