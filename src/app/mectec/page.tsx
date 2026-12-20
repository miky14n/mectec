import Image from "next/image";
import Link from "next/link";
import { Check, ClipboardCheck, Cpu, ShieldCheck, Wrench } from "lucide-react";
import { SITE, whatsappLink } from "@/config/site";
import NavbarMectec from "@/components/mectec/navbarmectec";
import Stats from "@/components/mectec/stats";
import WhyUs from "@/components/mectec/why-us";
import Process from "@/components/mectec/process";
import Services from "@/components/mectec/services";
import Brands from "@/components/mectec/brands";
import Testimonials from "@/components/mectec/testimonials";
import Contact from "@/components/mectec/contact";
import Footer from "@/components/mectec/footer";
import WhatsAppButton from "@/components/mectec/whatsapp-button";

const workflow = [
  {
    icon: Cpu,
    title: "Diagnóstico computarizado",
    text: "Escaneo y pruebas para encontrar la causa real.",
  },
  {
    icon: ClipboardCheck,
    title: "Presupuesto claro",
    text: "Te explicamos qué necesita y cuánto cuesta antes de empezar.",
  },
  {
    icon: Wrench,
    title: "Reparación especializada",
    text: "Solo lo necesario, con repuestos de calidad.",
  },
  {
    icon: ShieldCheck,
    title: "Entrega con respaldo",
    text: "Te mostramos el trabajo hecho y recomendaciones a futuro.",
  },
];

const highlights = [
  `Más de ${SITE.yearsExperience} años de experiencia profesional`,
  "Especialista en diagnóstico automotriz y mantenimiento preventivo",
  "Atención basada en evidencia técnica, no en cambios de piezas a prueba y error",
  "Compromiso con la transparencia y el cuidado a largo plazo de tu vehículo",
];

export default function Home() {
  return (
    <>
      <NavbarMectec />
      <main className="bg-background">
        <section
      id="top"
      className="relative overflow-hidden pt-32 pb-20 px-4 sm:px-6 lg:px-8 bg-background"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 right-0 h-[480px] w-[480px] rounded-full bg-accent/20 blur-3xl"
      />
      <div className="relative max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Text Content */}
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 motion-reduce:animate-none">
            <div className="space-y-5">
              <p className="text-brand font-semibold text-sm uppercase tracking-wide">
                Taller mecánico en {SITE.city}
              </p>
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-foreground leading-tight text-balance">
                El cuidado que tu vehículo merece
              </h1>
              <p className="text-lg sm:text-xl text-foreground/70 leading-relaxed text-pretty">
                En {SITE.name} primero diagnosticamos y luego proponemos la
                mejor solución: mantenimiento preventivo y reparación
                especializada, siempre con transparencia y sin costos ocultos.
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-col flex-wrap gap-4 sm:flex-row">
              <Link
                href="/agendar-cita"
                className="inline-flex min-h-12 items-center justify-center rounded bg-accent px-6 py-3 text-center font-semibold text-accent-foreground transition-colors hover:bg-accent/90">
                Reservar en línea
              </Link>
              <a
                href={whatsappLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center rounded border-2 border-foreground/20 px-6 py-3 text-center font-semibold text-foreground transition-colors hover:border-foreground/50">
                Agendar por WhatsApp
              </a>
              <a
                href="#services"
                className="px-8 py-3 border-2 border-foreground/20 text-foreground font-semibold rounded hover:border-foreground/50 transition-colors text-center">
                Ver servicios
              </a>
            </div>

            <p className="text-sm text-foreground/60">
              Más de {SITE.yearsExperience} años de experiencia ·{" "}
              {SITE.hoursLabel}
            </p>
          </div>

          {/* Visual Element */}
          <div className="rounded-2xl border border-border bg-card/80 p-6 sm:p-8 shadow-2xl shadow-accent/10 animate-in fade-in slide-in-from-bottom-6 duration-700 delay-150 fill-mode-both motion-reduce:animate-none">
            <p className="text-sm font-semibold uppercase tracking-wide text-foreground/60">
              Así trabajamos
            </p>
            <ol className="mt-6 space-y-5">
              {workflow.map((step, i) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-4">
                    <div className="relative flex flex-col items-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-brand">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      {i < workflow.length - 1 && (
                        <span className="mt-2 h-full w-px bg-border" />
                      )}
                    </div>
                    <div className="pb-1">
                      <p className="font-semibold text-foreground">
                        {i + 1}. {step.title}
                      </p>
                      <p className="text-sm text-foreground/60">{step.text}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
        <Stats />
        <WhyUs />
        <Services />
        <Process />
        <Brands />
        <section
      id="founder"
      className="py-20 px-4 sm:px-6 lg:px-8 bg-background"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-12 items-center">
          <div className="flex justify-center">
            <div className="relative aspect-[4/5] w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-accent/10">
              <Image
                src="/owner.jpeg"
                fill
                sizes="(min-width: 768px) 384px, 100vw"
                alt={`${SITE.founder}, fundador de ${SITE.name}`}
                className="object-cover object-[center_35%]"
              />
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-3">
              <p className="text-brand font-semibold text-sm uppercase tracking-wide">
                Fundador de {SITE.name}
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold text-foreground text-balance">
                {SITE.founder}
              </h2>
              <p className="text-lg text-brand font-semibold">
                Especialista en diagnóstico y mantenimiento automotriz
              </p>
            </div>

            <p className="text-lg text-foreground/70 leading-relaxed">
              Con más de{" "}
              <strong className="text-foreground">
                {SITE.yearsExperience} años de experiencia
              </strong>{" "}
              en el sector automotriz, Rafael fundó {SITE.name} con una visión
              clara: un servicio donde el diagnóstico profesional, la
              transparencia y la confianza sean la base de cada intervención.
            </p>

            <blockquote className="border-l-4 border-accent pl-5 text-lg text-foreground/70 leading-relaxed">
              <strong className="text-foreground">
                “Sin diagnóstico, no hay reparación.”
              </strong>{" "}
              Cada recomendación se basa en una evaluación técnica precisa,
              evitando reemplazos innecesarios para que tu vehículo conserve su
              rendimiento y valor a largo plazo.
            </blockquote>

            <ul className="space-y-3 pt-2">
              {highlights.map((item) => (
                <li key={item} className="flex gap-3">
                  <Check
                    className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand"
                    aria-hidden="true"
                  />
                  <span className="text-foreground">{item}</span>
                </li>
              ))}
            </ul>

            <a
              href={whatsappLink(`Hola ${SITE.founder.split(" ")[0]}, quiero hacer una consulta`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block px-8 py-3 mt-2 bg-accent text-accent-foreground font-semibold rounded hover:bg-accent/90 transition-colors"
            >
              Hablar con Rafael
            </a>
          </div>
        </div>
      </div>
    </section>
        <Testimonials />
        <Contact />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
