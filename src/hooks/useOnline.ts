import { useCallback, useEffect, useRef, useState } from 'react';
import { slide } from '../../shared/game.ts';
import type { BestOf, MatchEnd, RoomState, RoundEnd, RoundStart } from '../../shared/protocol.ts';
import { socket } from '../socket.ts';
import type { GameView } from '../types.ts';

export interface OnlineGame extends GameView {
  opp: { board: number[]; moves: number; wrong: number; finishedTime: number | null };
  roundEnd: RoundEnd | null;
}

const NET_ERROR = 'Không kết nối được máy chủ. Thử lại sau.';
type AckResult = { ok: true; code: string } | { ok: false; error: string };
const toError = (err: Error | null, res?: AckResult): string | null =>
  err || !res ? NET_ERROR : res.ok ? null : res.error;

/** Connection, room and the current online round, driven by server events. */
export function useOnline() {
  const [connected, setConnected] = useState(socket.connected);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [matchEnd, setMatchEnd] = useState<MatchEnd | null>(null);
  const [game, setGameState] = useState<OnlineGame | null>(null);

  // Taps can come faster than React re-renders, so moves read the latest board from a ref.
  const gameRef = useRef<OnlineGame | null>(null);
  const setGame = useCallback((next: OnlineGame | null) => {
    gameRef.current = next;
    setGameState(next);
  }, []);
  const patch = useCallback(
    (fn: (g: OnlineGame) => Partial<OnlineGame>) => {
      const g = gameRef.current;
      if (g) setGame({ ...g, ...fn(g) });
    },
    [setGame],
  );

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => {
      setConnected(false);
      setRoom(null);
      setMatchEnd(null);
      setGame(null);
    };
    const onRoomState = (s: RoomState) => setRoom(s);
    const onRoundStart = (r: RoundStart) => {
      setMatchEnd(null);
      setGame({
        round: r.round,
        pattern: r.pattern,
        board: r.board,
        phase: 'rolling',
        startedAt: null,
        endedAt: null,
        moves: 0,
        wrong: 0,
        finishedTime: null,
        flashKey: 0,
        opp: { board: r.board, moves: 0, wrong: 0, finishedTime: null },
        roundEnd: null,
      });
    };
    const onGo = () => patch(() => ({ phase: 'playing', startedAt: Date.now() }));
    const onSync = ({ board }: { board: number[] }) => patch(() => ({ board }));
    const onOppBoard = ({ board, moves }: { board: number[]; moves: number }) =>
      patch((g) => ({ opp: { ...g.opp, board, moves } }));
    const onWrong = ({ wrong }: { wrong: number }) => patch((g) => ({ wrong, flashKey: g.flashKey + 1 }));
    const onOppWrong = ({ wrong }: { wrong: number }) => patch((g) => ({ opp: { ...g.opp, wrong } }));
    const onFinished = ({ id, time }: { id: string; time: number }) =>
      patch((g) =>
        id === socket.id ? { phase: 'finished', finishedTime: time } : { opp: { ...g.opp, finishedTime: time } },
      );
    const onRoundEnd = (r: RoundEnd) =>
      patch((g) => ({ phase: 'roundEnd', roundEnd: r, endedAt: g.endedAt ?? Date.now() }));
    const onMatchEnd = (m: MatchEnd) => setMatchEnd(m);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('round:start', onRoundStart);
    socket.on('round:go', onGo);
    socket.on('board:sync', onSync);
    socket.on('opponent:board', onOppBoard);
    socket.on('done:wrong', onWrong);
    socket.on('opponent:wrong', onOppWrong);
    socket.on('player:finished', onFinished);
    socket.on('round:end', onRoundEnd);
    socket.on('match:end', onMatchEnd);
    // The socket may have connected before these listeners existed: read the state now.
    setConnected(socket.connected);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('round:start', onRoundStart);
      socket.off('round:go', onGo);
      socket.off('board:sync', onSync);
      socket.off('opponent:board', onOppBoard);
      socket.off('done:wrong', onWrong);
      socket.off('opponent:wrong', onOppWrong);
      socket.off('player:finished', onFinished);
      socket.off('round:end', onRoundEnd);
      socket.off('match:end', onMatchEnd);
    };
  }, [patch, setGame]);

  const resetLocal = () => {
    setMatchEnd(null);
    setGame(null);
  };

  const create = (name: string) =>
    new Promise<string | null>((resolve) => {
      resetLocal();
      socket.timeout(5000).emit('room:create', { name }, (err, res) => resolve(toError(err, res)));
    });

  const join = (code: string, name: string) =>
    new Promise<string | null>((resolve) => {
      resetLocal();
      socket.timeout(5000).emit('room:join', { code, name }, (err, res) => resolve(toError(err, res)));
    });

  const quick = (name: string) =>
    new Promise<string | null>((resolve) => {
      resetLocal();
      socket.timeout(5000).emit('room:quick', { name }, (err, res) => resolve(toError(err, res)));
    });

  const leave = () => {
    socket.emit('room:leave');
    setRoom(null);
    resetLocal();
  };

  const move = (pos: number) => {
    const g = gameRef.current;
    if (!g || g.phase !== 'playing') return;
    const next = slide(g.board, pos);
    if (!next) return;
    setGame({ ...g, board: next, moves: g.moves + 1 });
    socket.emit('game:move', { pos });
  };

  const done = () => {
    if (gameRef.current?.phase === 'playing') socket.emit('game:done');
  };

  const rematch = () => {
    socket.emit('match:rematch');
    resetLocal();
  };

  return {
    connected,
    meId: socket.id ?? '',
    room,
    game,
    matchEnd,
    create,
    join,
    quick,
    leave,
    move,
    done,
    rematch,
    setReady: (ready: boolean) => socket.emit('player:ready', { ready }),
    nextRound: () => socket.emit('round:next'),
    setBestOf: (bestOf: BestOf) => socket.emit('room:settings', { bestOf }),
  };
}
