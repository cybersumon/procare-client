"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";

/**
 * Reusable motion utilities — motion/react।
 * prefers-reduced-motion respect করে; duration: fast 120–180ms, standard 200–300ms, stagger 40–80ms।
 */
export const MOTION_DURATION = {
  fast: 0.16,
  standard: 0.26,
  page: 0.36,
  stagger: 0.06,
} as const;

export const fadeInVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: MOTION_DURATION.standard, ease: "easeOut" } },
};

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: MOTION_DURATION.standard, ease: "easeOut" } },
};

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: MOTION_DURATION.stagger } },
};

export const cardEntranceVariants: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: MOTION_DURATION.standard, ease: "easeOut" },
  },
};

export const modalVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 8 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { duration: MOTION_DURATION.fast, ease: "easeOut" } },
  exit: { opacity: 0, scale: 0.96, y: 8, transition: { duration: MOTION_DURATION.fast, ease: "easeIn" } },
};

export const drawerVariants: Variants = {
  hidden: { opacity: 0, x: 24 },
  visible: { opacity: 1, x: 0, transition: { duration: MOTION_DURATION.standard, ease: "easeOut" } },
  exit: { opacity: 0, x: 24, transition: { duration: MOTION_DURATION.fast, ease: "easeIn" } },
};

export const hoverLift = {
  whileHover: { y: -2, transition: { duration: MOTION_DURATION.fast } },
  whileTap: { scale: 0.99 },
} as const;

interface MotionWrapperProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/** Fade-in on mount; reduced motion হলে সরাসরি দেখায়। */
export function FadeIn({ children, className, delay = 0 }: MotionWrapperProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={fadeInVariants}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

/** Fade-up on mount। */
export function FadeUp({ children, className, delay = 0 }: MotionWrapperProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={fadeUpVariants}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

/** Staggered children container — children-এ motion.div variants ব্যবহার করুন। */
export function StaggerGroup({ children, className }: MotionWrapperProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      variants={staggerContainerVariants}
    >
      {children}
    </motion.div>
  );
}

/** Card entrance — stagger container-এর child হিসেবে ব্যবহারযোগ্য। */
export function CardEntrance({ children, className }: MotionWrapperProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} variants={cardEntranceVariants}>
      {children}
    </motion.div>
  );
}
