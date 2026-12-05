import logging

import uvicorn

from resq import config

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
uvicorn.run("resq.city.app:app", host="0.0.0.0", port=config.CITY_PORT, log_level="info")
