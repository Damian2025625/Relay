"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, Info } from "lucide-react";

const VARIANTS = {
  success: {
    icon: CheckCircle2,
    iconClass: "text-green-400 dark:text-green-700",
    bg: "bg-ink",
  },
  error: {
    icon: XCircle,
    iconClass: "text-red-400 dark:text-red-700",
    bg: "bg-ink",
  },
  info: {
    icon: Info,
    iconClass: "text-blue-400 dark:text-blue-700",
    bg: "bg-ink",
  },
};

/**
 * Single toast notification.
 *
 * Props:
 *   message  – string to display
 *   type     – "success" | "error" | "info"  (default: "success")
 *   onDone   – called when the 3 s auto-dismiss timer fires
 */
export function Toast({ message, type = "success", onDone }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);

  const { icon: Icon, iconClass, bg } = VARIANTS[type] ?? VARIANTS.success;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.96 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`fixed bottom-6 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2.5 rounded-lg ${bg} px-4 py-3 text-[13px] font-medium text-white shadow-xl dark:text-black`}
    >
      <Icon size={16} className={iconClass} />
      {message}
    </motion.div>
  );
}

/**
 * Drop-in wrapper — renders the toast inside AnimatePresence.
 *
 * Usage:
 *   const [toast, setToast] = useState(null);
 *   // show:   setToast({ message: "Saved!", type: "success" })
 *   // or:     setToast("Saved!")          ← string shorthand (success)
 *
 *   <ToastContainer toast={toast} onDone={() => setToast(null)} />
 */
export function ToastContainer({ toast, onDone }) {
  const normalized =
    typeof toast === "string" ? { message: toast, type: "success" } : toast;

  return (
    <AnimatePresence>
      {normalized && (
        <Toast
          key={normalized.message}
          message={normalized.message}
          type={normalized.type ?? "success"}
          onDone={onDone}
        />
      )}
    </AnimatePresence>
  );
}
