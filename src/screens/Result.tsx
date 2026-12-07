import { PENALTY_MS, formatTime } from '../../shared/game.ts';
import type { MatchEnd } from '../../shared/protocol.ts';
import { FlagIcon, TrophyIcon } from '../components/Icons.tsx';

interface Props {
  result: MatchEnd;
  meId: string;
  opponentPresent: boolean;
  onRematch: () => void;
  onHome: () => void;
}

export function Result({ result, meId, opponentPresent, onRematch, onHome }: Props) {
  const oppId = Object.keys(result.names).find((id) => id !== meId) ?? '';
  const oppName = result.names[oppId] ?? 'Đối thủ';
  const won = result.winnerId === meId;
  const myWins = result.rounds.filter((r) => r.winnerId === meId).length;
  const oppWins = result.rounds.filter((r) => r.winnerId === oppId).length;
  const mine = result.stats[meId] ?? { moves: 0, wrong: 0 };

  const cell = (round: MatchEnd['rounds'][number], id: string) => {
    const time = round.times[id];
    const wrong = round.wrong[id] ?? 0;
    const best = round.winnerId === id;
    return (
      <span className={best ? 'best' : ''}>
        {time === null || time === undefined ? '—' : formatTime(time, true)}
        {wrong > 0 && <span className="penalty small"> (+{(wrong * PENALTY_MS) / 1000}s)</span>}
      </span>
    );
  };

  return (
    <main className="screen result">
      <div className="result-head">
        <div className={`result-badge${won ? '' : ' lost'}`}>{won ? <TrophyIcon /> : <FlagIcon />}</div>
        <h1 className="result-title">{won ? 'Bạn thắng!' : 'Bạn thua'}</h1>
        <p className="muted">
          {result.reason === 'left'
            ? won
              ? `${oppName} đã rời trận`
              : 'Trận đã kết thúc'
            : won
              ? `Thắng chung cuộc trước ${oppName}`
              : `${oppName} thắng chung cuộc`}
        </p>
      </div>

      <section className="card scoreboard" aria-label="Tỉ số">
        <div>
          <div className="small muted">Bạn</div>
          <div className={`score${won ? ' win' : ''}`}>{myWins}</div>
        </div>
        <div className="score-dash">–</div>
        <div>
          <div className="small muted">{oppName}</div>
          <div className={`score${!won && result.winnerId ? ' win' : ''}`}>{oppWins}</div>
        </div>
      </section>

      {result.rounds.length > 0 && (
        <section className="stack-tight">
          <div className="section-label">Chi tiết từng ván</div>
          <div className="card rounds-table" role="table">
            <div className="rt-row rt-head" role="row">
              <span role="columnheader">Ván</span>
              <span role="columnheader">Bạn</span>
              <span role="columnheader">{oppName}</span>
            </div>
            {result.rounds.map((r) => (
              <div className="rt-row" role="row" key={r.round}>
                <span className="muted" role="cell">
                  {r.round}
                </span>
                <span role="cell">{cell(r, meId)}</span>
                <span role="cell">{cell(r, oppId)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="stats">
        <div className="card stat">
          <div className="small muted">Tổng nước</div>
          <div className="stat-value">{mine.moves}</div>
        </div>
        <div className="card stat">
          <div className="small muted">XONG sai</div>
          <div className="stat-value">{mine.wrong}</div>
        </div>
      </section>

      <div className="stack btn-bottom">
        <button className="btn btn-primary" onClick={onRematch}>
          {opponentPresent ? 'Tái đấu' : 'Về phòng chờ'}
        </button>
        <button className="btn btn-secondary" onClick={onHome}>
          Về trang chủ
        </button>
      </div>
    </main>
  );
}
