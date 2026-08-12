from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.api.deps import get_user_from_token
from app.db.session import async_session_maker
from app.realtime.connection_manager import manager

router = APIRouter(tags=["realtime"])


@router.websocket("/ws/jobs")
async def jobs_websocket(websocket: WebSocket, token: str) -> None:
    async with async_session_maker() as db:
        user = await get_user_from_token(token, db)

    if user is None:
        await websocket.close(code=4401)
        return

    await manager.connect(user.id, websocket)
    try:
        while True:
            # Client doesn't need to send anything; keep the connection open
            # and drop it cleanly if the browser closes it.
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(user.id, websocket)
