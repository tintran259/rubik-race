import { useEffect, useState } from 'react';
import { PENALTY_MS, formatTime } from '../shared/game.ts';
import { SEO } from '../shared/seo.ts';
import type { ControlMode } from './components/Board.tsx';
import { useOnline, type OnlineGame } from './hooks/useOnline.ts';
import { usePractice } from './hooks/usePractice.ts';
import { GameScreen } from './screens/GameScreen.tsx';
import { Home } from './screens/Home.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Result } from './screens/Result.tsx';

const NAME_KEY = 'tile-rush:name';
const CONTROL_KEY = 'tile-rush:control';
const savedControl = (): ControlMode => (localStorage.getItem(CONTROL_KEY) === 'tap' ? 'tap' : 'swipe');
const initialCode = new URLSearchParams(location.search).get('room') ?? '';

interface OnlineOverlayProps {
  game: OnlineGame;
  meId: string;
  oppName: string;
  meReady: boolean;
  oppReady: boolean;
  onNextRound: () => void;
}

/** Card shown over the board after DONE in an online round. */
function OnlineOverlay({ game, meId, oppName, meReady, oppReady, onNextRound }: OnlineOverlayProps) {
  if (game.phase === 'finished') {
    return (
      <div className="overlay">
        <div className="card overlay-card" role="status">
          <div className="eyebrow ok">KHỚP MẪU!</div>
          <div className="big-time">{formatTime(game.finishedTime ?? 0, true)}</div>
          <p className="muted">Đang chờ {oppName}… Đối thủ vẫn có thể thắng nếu xong với tổng thời gian thấp hơn.</p>
        </div>
      </div>
    );
  }

  const r = game.roundEnd;
  if (game.phase !== 'roundEnd' || !r) return null;
  const won = r.winnerId === meId;
  const oppId = Object.keys(r.times).find((id) => id !== meId) ?? '';
  const line = (id: string) => {
    const t = r.times[id];
    const wrong = r.wrong[id] ?? 0;
    return (
      <>
        {t === null || t === undefined ? 'Chưa xong' : formatTime(t, true)}
        {wrong > 0 && <span className="penalty small"> (+{(wrong * PENALTY_MS) / 1000}s)</span>}
      </>
    );
  };
  const next = game.round + 1;

  return (
    <div className="overlay">
      <div className="card overlay-card" role="status">
        <div className={`eyebrow ${won ? 'ok' : 'bad'}`}>{won ? 'BẠN THẮNG VÁN NÀY' : `${oppName} THẮNG VÁN NÀY`}</div>
        <div className="vs-rows">
          <div className="vs-row">
            <span>Bạn</span>
            <b>{line(meId)}</b>
          </div>
          <div className="vs-row">
            <span>{oppName}</span>
            <b>{line(oppId)}</b>
          </div>
        </div>
        {r.matchOver ? (
          <p className="muted">Đang tổng kết trận…</p>
        ) : (
          <>
            <button className="btn btn-primary full" disabled={meReady} onClick={onNextRound}>
              {meReady ? `Đã sẵn sàng ván ${next}` : `Bắt đầu ván ${next}`}
            </button>
            <p className="muted small" aria-live="polite">
              {oppReady ? (
                <span className="status-ready">{oppName} đã sẵn sàng</span>
              ) : meReady ? (
                `Đang chờ ${oppName} bấm bắt đầu…`
              ) : (
                `Ván ${next} bắt đầu khi cả hai cùng bấm`
              )}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function App() {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const online = useOnline();
  const practice = usePractice();

  const [controlMode, setControlMode] = useState<ControlMode>(savedControl);

  useEffect(() => {
    localStorage.setItem(NAME_KEY, name);
  }, [name]);

  useEffect(() => {
    localStorage.setItem(CONTROL_KEY, controlMode);
  }, [controlMode]);

  const controls = { controlMode, onControlModeChange: setControlMode };

  // Arrived from an invite link: drop ?room= once inside a room so a reload does not rejoin.
  useEffect(() => {
    if (online.room && location.search) history.replaceState(null, '', location.pathname);
  }, [online.room]);

  // A tab title per screen, so the tab (and history) says where the player is.
  const pageTitle = practice.game
    ? `Luyện tập · Tile Rush`
    : !online.room
      ? SEO.title
      : online.matchEnd
        ? 'Kết quả trận · Tile Rush'
        : online.game && online.room.phase !== 'lobby'
          ? `Ván ${online.game.round} · Tile Rush`
          : `Phòng ${online.room.code} · Tile Rush`;
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  if (practice.game) {
    const g = practice.game;
    return (
      <GameScreen
        game={g}
        title={`Luyện tập · Ván ${g.round}`}
        {...controls}
        onMove={practice.move}
        onDone={practice.done}
        onLeave={practice.stop}
        overlay={
          g.phase === 'roundEnd' && (
            <div className="overlay">
              <div className="card overlay-card" role="status">
                <div className="eyebrow ok">KHỚP MẪU!</div>
                <div className="big-time">{formatTime(g.finishedTime ?? 0, true)}</div>
                <p className="muted">
                  {g.moves} nước · {g.wrong} lần XONG sai
                </p>
                <button className="btn btn-primary full" onClick={practice.start}>
                  Bắt đầu ván {g.round + 1}
                </button>
                <button className="btn btn-secondary full" onClick={practice.stop}>
                  Về trang chủ
                </button>
              </div>
            </div>
          )
        }
      />
    );
  }

  const { room, game, matchEnd, meId } = online;

  if (room) {
    const opp = room.players.find((p) => p.id !== meId);
    const me = room.players.find((p) => p.id === meId);

    if (matchEnd) {
      return (
        <Result
          result={matchEnd}
          meId={meId}
          opponentPresent={!!opp}
          onRematch={online.rematch}
          onHome={online.leave}
        />
      );
    }

    if (game && room.phase !== 'lobby') {
      const oppName = opp?.name ?? 'Đối thủ';
      return (
        <GameScreen
          game={game}
          title={`Ván ${game.round} · BO${room.bestOf}`}
          subtitle={`Bạn ${me?.wins ?? 0} – ${opp?.wins ?? 0} ${oppName}`}
          {...controls}
          opponent={{ name: oppName, board: game.opp.board, finishedTime: game.opp.finishedTime }}
          overlay={
            <OnlineOverlay
              game={game}
              meId={meId}
              oppName={oppName}
              meReady={room.phase === 'roundEnd' && !!me?.ready}
              oppReady={room.phase === 'roundEnd' && !!opp?.ready}
              onNextRound={online.nextRound}
            />
          }
          onMove={online.move}
          onDone={online.done}
          onLeave={online.leave}
        />
      );
    }

    return (
      <Lobby
        room={room}
        meId={meId}
        onLeave={online.leave}
        onReady={online.setReady}
        onBestOf={online.setBestOf}
      />
    );
  }

  return (
    <Home
      name={name}
      onNameChange={setName}
      {...controls}
      connected={online.connected}
      initialCode={initialCode}
      onCreate={() => online.create(name)}
      onQuick={() => online.quick(name)}
      onJoin={(code) => online.join(code, name)}
      onPractice={practice.start}
    />
  );
}
