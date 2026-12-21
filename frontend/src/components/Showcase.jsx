import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";

const slides = [
  {
    photo: "orchestra",
    alt: "A conductor leading an orchestra under a chandelier",
    title: "The art of",
    accent: "being there.",
  },
  {
    photo: "ballet",
    alt: "A ballerina suspended in a leap",
    title: "Grace in",
    accent: "every step.",
  },
  {
    photo: "jazz",
    alt: "A saxophonist under a warm spotlight",
    title: "The sound of",
    accent: "after hours.",
  },
];

export default function Showcase() {
  const [index, select] = useState(0);
  const reduced = useReducedMotion();
  const slide = slides[index];
  const step = (delta) =>
    select((i) => (i + delta + slides.length) % slides.length);
  return (
    <aside className="stage" aria-label="Performing arts gallery">
      <AnimatePresence initial={false}>
        <motion.img
          key={slide.photo}
          className="stage-photo"
          src={"/" + slide.photo + ".png"}
          alt={slide.alt}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.72 }}
        />
      </AnimatePresence>
      <div className="stage-shade" />
      <a className="brand" href="/" aria-label="ÉVENTRA home">
        <img src="/mark.svg" alt="" />
        ÉVENTRA
      </a>
      <div className="caption" aria-live="polite">
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.65 }}
        >
          {slide.title}
          <br />
          <em>{slide.accent}</em>
        </motion.div>
      </div>
      <div className="controls">
        <div className="counter" aria-label={"Image " + (index + 1) + " of 3"}>
          0{index + 1}
          <span className="track">
            <motion.span
              animate={{ x: index * 100 + "%" }}
              transition={{ duration: 0.45 }}
            />
          </span>
          <span>03</span>
        </div>
        <div className="flex gap-3">
          <button aria-label="Previous image" onClick={() => step(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next image" onClick={() => step(1)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </aside>
  );
}
