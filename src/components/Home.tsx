import { GROUPS, ITEMS, type Tab } from '../catalog';

export default function Home({ onPick }: { onPick: (tab: Tab, id: string) => void }) {
  return (
    <div className="home">
      <section className="hero">
        <h2>كل أدوات الملفات في مكان واحد</h2>
        <p>ارفع الملف، عدّل ما تريد، ونزّل النتيجة. مجاني وبلا حدود، وكل شيء يعمل داخل متصفحك.</p>
      </section>

      {GROUPS.map((g) => (
        <section className="group" key={g.tab}>
          <div className="gh">
            <h3>{g.icon} {g.title}</h3>
            <p>{g.sub}</p>
          </div>
          <div className="cards">
            {ITEMS.filter((i) => i.tab === g.tab).map((i) => (
              <button key={g.tab + i.id} className={'tcard tone' + i.tone} onClick={() => onPick(i.tab, i.id)}>
                <span className="ico">{i.icon}</span>
                <b>{i.label}</b>
                <span className="d">{i.desc}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
