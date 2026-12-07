import { useState } from 'react';
import { PENALTY_MS } from '../../shared/game.ts';
import type { ControlMode } from '../components/Board.tsx';
import { ControlToggle } from '../components/ControlToggle.tsx';
import { ClockIcon, HelpIcon } from '../components/Icons.tsx';

const LOGO = [0, 2, 4, 5, 1, 3, 3, 4, 0];
const LOGO_HEX = ['#E5484D', '#F76B15', '#FFD60A', '#30A46C', '#3E63DD', '#F1F3F5'];

interface Props {
  name: string;
  onNameChange: (name: string) => void;
  controlMode: ControlMode;
  onControlModeChange: (mode: ControlMode) => void;
  connected: boolean;
  initialCode: string;
  onCreate: () => Promise<string | null>;
  onQuick: () => Promise<string | null>;
  onJoin: (code: string) => Promise<string | null>;
  onPractice: () => void;
}

export function Home(props: Props) {
  const { name, onNameChange, controlMode, onControlModeChange, connected, initialCode } = props;
  const { onCreate, onQuick, onJoin, onPractice } = props;
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const run = async (action: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await action();
    setBusy(false);
    if (err) setError(err);
  };

  const offline = !connected;

  return (
    <main className="screen home">
      <div className="logo-block">
        <div className="logo-grid" aria-hidden="true">
          {LOGO.map((c, i) => (
            <div key={i} style={{ background: LOGO_HEX[c] }} />
          ))}
        </div>
        <h1 className="wordmark">TILE RUSH</h1>
        <p className="muted tagline">Trượt ô, khớp mẫu, nhanh hơn đối thủ.</p>
      </div>

      <div className="field">
        <label htmlFor="player-name">Tên của bạn</label>
        <input
          id="player-name"
          className="input"
          value={name}
          maxLength={16}
          placeholder="VD: Minh_Speed"
          autoComplete="nickname"
          onChange={(e) => onNameChange(e.target.value)}
        />
      </div>

      <div className="control-setting">
        <div>
          <div className="section-label">Cách điều khiển</div>
          <div className="small muted">
            {controlMode === 'swipe' ? 'Đặt ngón tay lên ô rồi vuốt về phía ô trống' : 'Chạm vào ô để trượt về phía ô trống'}
          </div>
        </div>
        <ControlToggle mode={controlMode} onChange={onControlModeChange} />
      </div>

      <div className="stack">
        <button className="btn btn-primary" disabled={busy || offline} onClick={() => run(onCreate)}>
          Tạo phòng mới
        </button>
        <button className="btn btn-secondary" disabled={busy || offline} onClick={() => run(onQuick)}>
          Ghép trận ngẫu nhiên
        </button>
      </div>

      <div className="divider">
        <span />
        hoặc vào bằng mã
        <span />
      </div>

      <form
        className="field"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) run(() => onJoin(code));
        }}
      >
        <label htmlFor="room-code">Mã phòng</label>
        <div className="row">
          <input
            id="room-code"
            className="input input-code"
            value={code}
            maxLength={4}
            placeholder="K7Q2"
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button type="submit" className="btn btn-blue btn-join" disabled={busy || offline || !code.trim()}>
            Vào
          </button>
        </div>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {offline && (
        <p className="muted small" role="status">
          Đang kết nối máy chủ…
        </p>
      )}

      {showRules && (
        <section className="card rules" aria-label="Luật chơi">
          <h2>Luật chơi</h2>
          <ul>
            <li>Đầu mỗi ván, hộp lắc ra một mẫu 3×3. Cả hai người có cùng mẫu và cùng bàn xuất phát.</li>
            <li>
              Vuốt (hoặc chạm, tùy cài đặt) một ô nằm cùng hàng hoặc cùng cột với ô trống, cả dãy sẽ trượt về phía ô
              trống.
            </li>
            <li>Xếp khung 3×3 ở giữa bàn giống mẫu rồi bấm XONG.</li>
            <li>Bấm XONG khi chưa khớp bị cộng {PENALTY_MS / 1000} giây. Tổng thời gian thấp hơn thắng ván.</li>
          </ul>
        </section>
      )}

      <div className="row footer-row">
        <button className="btn btn-ghost" onClick={onPractice}>
          <ClockIcon />
          Luyện tập
        </button>
        <button className="btn btn-ghost" aria-expanded={showRules} onClick={() => setShowRules((v) => !v)}>
          <HelpIcon />
          Luật chơi
        </button>
      </div>
    </main>
  );
}
