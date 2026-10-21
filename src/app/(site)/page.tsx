import Image from "next/image";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import { LashOrnament, Orbit, SectionTitle, Sparkle, Sparkles } from "@/components/Decor";
import { getBusinessHours, getServices, getSettings } from "@/lib/data";
import { fmtDuration, fmtMoney, waLink } from "@/lib/format";
import { WEEKDAYS } from "@/lib/types";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as React.CSSProperties;

const STEPS = [
  { n: "01", title: "Escolha o serviço", text: "Extensão, manutenção, lash lifting ou remoção." },
  { n: "02", title: "Data e horário", text: "Veja a agenda em tempo real e escolha o melhor momento." },
  { n: "03", title: "Garanta com Pix", text: "Pague o sinal e receba a confirmação no WhatsApp." },
];

const HIGHLIGHTS = [
  { title: "Mapping personalizado", text: "Desenho pensado para o formato dos seus olhos e o efeito que você deseja." },
  { title: "Biossegurança", text: "Materiais higienizados e descartáveis em todos os atendimentos." },
  { title: "Fios de alta qualidade", text: "Leves e macios, para um resultado bonito e confortável." },
  { title: "Momento seu", text: "Ambiente tranquilo para você relaxar enquanto o olhar ganha vida." },
];

const FAQ = [
  { q: "Quanto tempo dura a extensão de cílios?", a: "Os fios acompanham o ciclo natural dos seus cílios. Por isso a manutenção é recomendada a cada 15 a 21 dias, para manter o volume sempre bonito." },
  { q: "Posso molhar os cílios depois da aplicação?", a: "Evite molhar nas primeiras 24 horas, enquanto a cola termina de curar. Depois disso, lave normalmente com espuma própria para cílios." },
  { q: "Como devo chegar para o atendimento?", a: "Sem maquiagem nos olhos, sem rímel e, se usar lentes de contato, traga o estojo para retirá-las durante o procedimento." },
  { q: "Quais cuidados no dia a dia?", a: "Escove os fios diariamente com a escovinha, evite produtos oleosos na região dos olhos, não esfregue e procure não dormir de bruços." },
  { q: "Como funciona o sinal?", a: "O sinal é pago via Pix no momento do agendamento para garantir seu horário e é descontado do valor do procedimento no dia." },
  { q: "Preciso remarcar. E agora?", a: "Pelo link do seu agendamento ou pela sua conta você remarca ou cancela sozinha, dentro do prazo da política de atendimento." },
];

export default async function Home() {
  const [services, settings, hours] = await Promise.all([getServices(), getSettings(), getBusinessHours()]);
  const categories = [...new Set(services.map((s) => s.category))];
  const marquee = services.map((s) => s.name);

  return (
    <>
      {/* ------------------------------------------------------------ Hero */}
      <section className="relative -mt-[69px] overflow-hidden pt-[69px]">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="pulse-glow absolute top-[-10%] right-[-10%] h-[60vw] max-h-[720px] w-[60vw] max-w-[720px] rounded-full bg-lilac-deep/25 orb" />
          <div className="pulse-glow absolute bottom-[-20%] left-[-15%] h-[40vw] max-h-[520px] w-[40vw] max-w-[520px] rounded-full bg-lilac/10 orb" style={d(-3000)} />
        </div>
        <Sparkles />

        <div className="relative mx-auto grid min-h-[calc(100svh-69px)] max-w-6xl items-center gap-6 px-4 py-12 md:grid-cols-[1.1fr_1fr] md:py-0">
          <div className="order-2 text-center md:order-1 md:text-left">
            <p className="eyebrow rise inline-flex items-center gap-2" style={d(100)}>
              <Sparkle size={10} /> Lash Designer <Sparkle size={10} />
            </p>
            <h1 className="mt-5 font-serif text-[3.2rem] leading-[1] font-medium sm:text-6xl md:text-7xl lg:text-[5.5rem]">
              <span className="rise block" style={d(250)}><span className="text-metal shimmer">Um olhar que</span></span>
              <span className="rise block italic" style={d(450)}><span className="text-lilac-metal shimmer">fala por você.</span></span>
            </h1>
            <p className="rise mx-auto mt-6 max-w-md text-base leading-relaxed text-muted md:mx-0 md:text-lg" style={d(650)}>
              Extensão de cílios feita fio a fio, com técnica, cuidado e produtos de alta qualidade.
              Agende online em menos de um minuto.
            </p>
            <div className="rise mt-9 flex flex-wrap justify-center gap-3 md:justify-start" style={d(850)}>
              <Link href="/agendar" className="btn btn-primary !px-8 !py-4">Agendar horário</Link>
              <Link href="#servicos" className="btn btn-ghost !px-8 !py-4">Ver serviços</Link>
            </div>
            <ul className="rise mt-10 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs tracking-widest text-muted uppercase md:justify-start" style={d(1050)}>
              {["Agenda 24h", "Pix seguro", "Lembrete no WhatsApp"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Sparkle size={8} className="text-lilac" /> {t}</li>
              ))}
            </ul>
          </div>

          <div className="relative order-1 mx-auto aspect-square w-[72vw] max-w-[500px] md:order-2 md:w-full">
            <div className="pulse-glow absolute inset-[18%] rounded-full bg-lilac-deep/35 orb" aria-hidden />
            <Orbit className="zoom-in" />
            <div className="zoom-in absolute inset-[6%]" style={d(200)}>
              <div className="float h-full w-full">
                <Image src="/logo.jpg" alt="Logo Luana Ribeiro Lash Designer" fill priority sizes="(max-width: 768px) 72vw, 460px" className="logo-blend object-contain" />
              </div>
            </div>
          </div>
        </div>

        <a href="#como-funciona" className="fade-in absolute bottom-6 left-1/2 hidden -translate-x-1/2 md:block" style={d(1600)} aria-label="Rolar para baixo">
          <span className="flex h-10 w-6 justify-center rounded-full border border-line pt-2">
            <span className="h-2 w-1 rounded-full bg-lilac [animation:scroll-dot_2s_ease-in-out_infinite]" />
          </span>
        </a>
      </section>

      {/* ------------------------------------------------------------ Faixa rolante */}
      {marquee.length > 0 && (
        <div className="marquee overflow-hidden border-y border-line/60 bg-surface/50 py-5" aria-hidden>
          <div className="marquee-track">
            {[0, 1].map((k) => (
              <div key={k} className="flex shrink-0 items-center">
                {[...marquee, ...marquee].map((name, i) => (
                  <span key={i} className="flex items-center gap-8 px-4 font-serif text-2xl whitespace-nowrap italic md:text-3xl">
                    <span className={i % 2 ? "text-lilac-metal" : "text-metal"}>{name}</span>
                    <Sparkle size={12} className="text-lilac" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ Como funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24">
        <Reveal><SectionTitle eyebrow="Simples assim" title="Como funciona" /></Reveal>
        <div className="relative mt-14 grid gap-5 md:grid-cols-3">
          <div className="absolute top-12 right-[16%] left-[16%] hidden h-px bg-gradient-to-r from-transparent via-lilac-deep/60 to-transparent md:block" aria-hidden />
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 150}>
              <div className="card spot h-full p-8 text-center">
                <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-lilac/40 bg-ink font-serif text-2xl text-lilac shadow-[0_0_30px_-8px_rgba(184,156,224,0.6)]">
                  {s.n}
                </span>
                <h3 className="mt-5 font-serif text-2xl text-silver">{s.title}</h3>
                <p className="mt-2 text-sm text-muted">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ Serviços */}
      <section id="servicos" className="relative scroll-mt-20 py-24">
        <div className="glow pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4">
          <Reveal><SectionTitle eyebrow="Procedimentos" title="Serviços" /></Reveal>
          {categories.map((cat) => (
            <div key={cat} className="mt-14">
              <Reveal><div className="divider mb-6 text-xs tracking-[0.3em] uppercase">{cat}</div></Reveal>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {services.filter((s) => s.category === cat).map((s, i) => (
                  <Reveal key={s.id} delay={(i % 3) * 120}>
                    <Link href={`/agendar?servico=${s.id}`} className="card spot group flex h-full flex-col p-7">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-serif text-2xl text-silver transition-colors group-hover:text-lilac-soft">{s.name}</h3>
                        <Sparkle size={14} className="mt-2 shrink-0 text-lilac opacity-0 transition duration-500 group-hover:rotate-90 group-hover:opacity-100" />
                      </div>
                      {s.description && <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{s.description}</p>}
                      <div className="mt-6 flex items-end justify-between border-t border-line/70 pt-4">
                        <span className="text-xs tracking-widest text-muted uppercase">{fmtDuration(s.duration_min)}</span>
                        <span className="font-serif text-3xl text-lilac">{fmtMoney(s.price_cents)}</span>
                      </div>
                      <span className="mt-3 flex items-center gap-2 text-xs tracking-[0.2em] text-lilac uppercase opacity-0 transition-all duration-500 group-hover:translate-x-1 group-hover:opacity-100">
                        Agendar <span aria-hidden>→</span>
                      </span>
                    </Link>
                  </Reveal>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ Diferenciais */}
      <section className="mx-auto max-w-6xl px-4 py-24">
        <Reveal><SectionTitle eyebrow="Cuidado em cada fio" title="Por que a Luana" /></Reveal>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((h, i) => (
            <Reveal key={h.title} delay={i * 120}>
              <div className="card spot h-full p-7">
                <Sparkle size={22} className="text-lilac drop-shadow-[0_0_8px_rgba(184,156,224,0.8)]" />
                <h3 className="mt-5 font-serif text-xl text-silver">{h.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{h.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ Sobre + horários */}
      <section id="sobre" className="mx-auto grid max-w-6xl scroll-mt-20 gap-5 px-4 py-24 md:grid-cols-3">
        <Reveal className="md:col-span-2">
          <div className="card relative h-full overflow-hidden p-8 md:p-10">
            <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-lilac-deep/20 orb" aria-hidden />
            <p className="eyebrow">Sobre</p>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl"><span className="text-metal shimmer">Luana Ribeiro</span></h2>
            <LashOrnament className="mt-2" width={120} />
            <p className="mt-4 leading-relaxed text-muted">
              Lash designer apaixonada por realçar a beleza natural de cada cliente. Cada atendimento é
              personalizado: analiso o formato dos seus olhos e o estilo que você busca para criar o
              mapping ideal — do efeito natural ao mega volume.
            </p>
            {settings.policies && (
              <div className="mt-8 rounded-xl border border-line/70 bg-ink/40 p-6">
                <h3 className="font-serif text-2xl text-lilac-soft">Políticas de atendimento</h3>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-muted">{settings.policies}</p>
              </div>
            )}
          </div>
        </Reveal>
        <Reveal delay={150}>
          <div className="card h-full p-8">
            <p className="eyebrow">Horários</p>
            <ul className="mt-5 space-y-3 text-sm">
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => {
                const h = hours.find((x) => x.weekday === wd);
                return (
                  <li key={wd} className="flex justify-between border-b border-line/50 pb-3">
                    <span className="text-muted">{WEEKDAYS[wd]}</span>
                    <span className={h?.is_open ? "" : "text-muted/50"}>
                      {h?.is_open ? `${h.open_time?.slice(0, 5)} – ${h.close_time?.slice(0, 5)}` : "Fechado"}
                    </span>
                  </li>
                );
              })}
            </ul>
            {settings.address && <p className="mt-6 text-sm text-muted">📍 {settings.address}</p>}
            <Link href="/agendar" className="btn btn-primary mt-6 w-full">Agendar</Link>
          </div>
        </Reveal>
      </section>

      {/* ------------------------------------------------------------ Dúvidas */}
      <section id="duvidas" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-24">
        <Reveal><SectionTitle eyebrow="Antes e depois" title="Dúvidas e cuidados" /></Reveal>
        <div className="mt-12 space-y-3">
          {FAQ.map((f, i) => (
            <Reveal key={f.q} delay={i * 70}>
              <details className="faq card spot group p-0">
                <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 md:p-6">
                  <span className="font-serif text-xl text-silver group-open:text-lilac-soft">{f.q}</span>
                  <span className="faq-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-lilac">+</span>
                </summary>
                <p className="faq-body px-5 pb-6 text-sm leading-relaxed text-muted md:px-6">{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ Chamada final */}
      <section className="px-4 py-16">
        <Reveal>
          <div className="card relative mx-auto max-w-5xl overflow-hidden px-6 py-16 text-center md:py-20">
            <div className="pulse-glow pointer-events-none absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-lilac-deep/30 orb" aria-hidden />
            <Sparkles />
            <div className="relative">
              <p className="eyebrow">Seu próximo olhar</p>
              <h2 className="mt-4 font-serif text-4xl md:text-6xl">
                <span className="text-metal shimmer">Pronta para se </span>
                <span className="text-lilac-metal shimmer italic">apaixonar?</span>
              </h2>
              <LashOrnament className="mx-auto mt-4" width={160} />
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href="/agendar" className="btn btn-primary !px-8 !py-4">Agendar agora</Link>
                {settings.whatsapp && (
                  <a href={waLink(settings.whatsapp, "Olá, Luana! Gostaria de tirar uma dúvida.")} className="btn btn-ghost !px-8 !py-4">
                    Falar no WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
