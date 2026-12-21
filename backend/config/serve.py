"""Start the production server with a limited trusted proxy configuration."""

import os

from waitress import serve

from .wsgi import application


def main():
    options = {
        "listen": f"0.0.0.0:{int(os.getenv('PORT', '8000'))}",
        "threads": 8,
    }
    if os.getenv("TRUST_HTTPS_PROXY", "").lower() == "true":
        proxy = os.getenv("TRUSTED_PROXY_IP")
        if not proxy:
            raise RuntimeError("Set TRUSTED_PROXY_IP to the address of the HTTPS proxy.")
        options.update(trusted_proxy=proxy, trusted_proxy_headers={"x-forwarded-proto"})
    serve(application, **options)


if __name__ == "__main__":
    main()
