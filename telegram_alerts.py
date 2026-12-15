import logging
import os
import httpx
from dotenv import load_dotenv

load_dotenv()


def hide_telegram_bot_urls(record):
    return "https://api.telegram.org/bot" not in record.getMessage()


# Telegram puts the bot token in the URL that HTTPX logs.
logging.getLogger("httpx").addFilter(hide_telegram_bot_urls)


# Sends an alert to Telegram
async def send_alert(metric, value, threshold):
    token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    if not token or not chat_id:
        print("Telegram is not configured")
        return False

    message = (
        "LocalLens Alert\n\n"
        f"Metric: {metric}\n"
        f"Current value: {value}\n"
        f"Threshold: {threshold}\n"
        "Status: Threshold exceeded"
    )

    url = f"https://api.telegram.org/bot{token}/sendMessage"

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                url,
                json={
                    "chat_id": chat_id,
                    "text": message
                }
            )

        return response.status_code == 200

    except httpx.RequestError:
        print("Telegram notification failed")
        return False