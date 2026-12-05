// Album: lưới 2 cột đều nhau. Ảnh thường khung dọc 3:4, ảnh "to" chiếm cả hàng (khung 4:5).
// Ảnh lẻ cuối một nhóm (không có ảnh đi cặp) tự thành ảnh to để lưới không bị hở.
import Photo from './Photo.jsx';

export function albumLayout(album) {
  const out = album.map((p) => ({ p, big: !!p.big }));
  let run = [];
  const flush = () => { if (run.length % 2) out[run[run.length - 1]].big = true; run = []; };
  out.forEach((it, i) => { if (it.big) flush(); else run.push(i); });
  flush();
  return out;
}

export default function Album({ album, verse }) {
  const items = albumLayout(album);
  return (
    <>
      {verse && <p className="cd-verse script" data-a="up">{verse.split('\n').map((l, i) => <span key={i}>{l}</span>)}</p>}
      <div className="cd-alb">
        {items.map(({ p, big }, i) => (
          <figure className={`al-ph${big ? ' big' : ''}`} data-a="curtain" style={{ '--d': `${(i % 2) * 0.12}s` }} key={`${p.src}-${i}`}>
            <Photo p={p} kind={big ? 'f' : 't'} loading="lazy" alt="Ảnh cưới" />
          </figure>
        ))}
      </div>
    </>
  );
}
