"""Start all local services and open the unified company website."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import webbrowser


ROOT = Path(__file__).resolve().parents[1]
STATE = ROOT / "deployment" / "state"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    subprocess.run(
        [sys.executable, str(ROOT / "deployment" / "manage.py"), "install"],
        cwd=ROOT,
        check=True,
    )
    settings = json.loads((STATE / "settings.json").read_text(encoding="utf-8"))
    customer_url = f"http://localhost:{settings['web_port']}/"
    print(f"\nWebsite: {customer_url}")
    print(f"Employee workspace: {customer_url}staff")
    print(f"Customer account: {customer_url}account")
    if not args.no_browser and not webbrowser.open(customer_url):
        print("Browser did not open automatically; copy the website URL above.")


if __name__ == "__main__":
    main()
