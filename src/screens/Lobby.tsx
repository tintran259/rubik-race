import { useState } from 'react';
import { PENALTY_MS } from '../../shared/game.ts';
import type { BestOf, RoomState } from '../../shared/protocol.ts';
import { BackIcon, CopyIcon, ShareIcon } from '../components/Icons.tsx';

interface Props {
  room: RoomState;
  meId: string;
  onLeave: () => void;
  onReady: (ready: boolean) => void;
  onBestOf: (bestOf: BestOf) => void;
}

const AVATAR_COLORS = ['#3E63DD', '#F76B15'];

export function Lobby({ room, meId, onLeave, onReady, onBestOf }: Props) {
  const [copied, setCopied] = useState(false);
  const me = room.players.find((p) => p.id === meId);
  const isHost = !!me?.isHost;
  const full = room.players.length === 2;
  const link = `${location.origin}/?room=${room.code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the code is on screen anyway.
    }
  };

  const share = async () => {
    const text = `Vào chơi Tile Rush với mình! Mã phòng: ${room.code}`;
    if (navigator.share) {
      await navigator.share({ title: 'Tile Rush', text, url: link }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(link).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <main className="screen lobby">
      <div className="topbar">
        <button className="icon-btn" aria-label="Rời phòng" onClick={onLeave}>
          <BackIcon />
        </button>
        <h1 className="screen-title">{room.quick ? 'Ghép trận' : 'Phòng chờ'}</h1>
      </div>

      {room.quick && !full ? (
        <section className="card searching" role="status">
          <div className="spinner" aria-hidden="true" />
          <div className="roll-title">Đang tìm đối thủ…</div>
          <p className="muted">Trận sẽ bắt đầu ngay khi có người vào.</p>
        </section>
      ) : (
        <section className="card room-code-card">
          <div className="eyebrow">Mã phòng</div>
          <div className="room-code">{room.code}</div>
          <div className="row">
            <button className="btn btn-dark btn-small" onClick={copy}>
              <CopyIcon />
              {copied ? 'Đã chép' : 'Sao chép'}
            </button>
            <button className="btn btn-dark btn-small" onClick={share}>
              <ShareIcon />
              Gửi link mời
            </button>
          </div>
        </section>
      )}

      <section className="stack-tight" aria-label="Người chơi">
        <div className="section-label">Người chơi ({room.players.length}/2)</div>
        {room.players.map((p, i) => (
          <div key={p.id} className={`player-row${p.ready ? ' ready' : ''}`}>
            <div className="avatar" style={{ background: AVATAR_COLORS[i] }}>
              {p.name.charAt(0).toUpperCase()}
            </div>
            <div className="grow">
              <div className="player-name">{p.id === meId ? `${p.name} (bạn)` : p.name}</div>
              <div className="muted small">{p.isHost ? 'Chủ phòng' : 'Khách'}</div>
            </div>
            <div className={p.ready ? 'status-ready' : 'status-wait'}>{p.ready ? 'SẴN SÀNG' : 'Đang chờ…'}</div>
          </div>
        ))}
        {!full && (
          <div className="player-row empty">
            <div className="avatar avatar-empty" aria-hidden="true">
              ?
            </div>
            <div className="muted">Chờ người chơi thứ hai vào phòng…</div>
          </div>
        )}
      </section>

      <section className="stack-tight" aria-label="Cài đặt trận">
        <div className="section-label">Cài đặt trận</div>
        <div className="card settings">
          <div className="setting-row">
            <span>Thể thức</span>
            <div className="seg" role="group" aria-label="Thể thức">
              {([1, 3, 5] as BestOf[]).map((b) => (
                <button
                  key={b}
                  className={room.bestOf === b ? 'active' : ''}
                  aria-pressed={room.bestOf === b}
                  disabled={!isHost}
                  onClick={() => onBestOf(b)}
                >
                  BO{b}
                </button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span>Phạt khi bấm XONG sai</span>
            <span className="penalty">+{PENALTY_MS / 1000} giây</span>
          </div>
          <div className="setting-row">
            <span>Xem bàn đối thủ</span>
            <span className="status-ready">Bật · góc nhỏ</span>
          </div>
        </div>
        {!isHost && <p className="muted small">Chủ phòng chọn thể thức.</p>}
      </section>

      {!room.quick && (
        <button
          className={`btn ${me?.ready ? 'btn-secondary' : 'btn-primary'} btn-bottom`}
          onClick={() => onReady(!me?.ready)}
        >
          {me?.ready ? (full ? 'Hủy sẵn sàng' : 'Đã sẵn sàng · chờ đối thủ') : 'Sẵn sàng'}
        </button>
      )}
    </main>
  );
}
