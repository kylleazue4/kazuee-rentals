import { useEffect, useState } from "react";

export function Toast() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timer: number | undefined;
    const show = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMessage(""), 3200);
    };
    window.addEventListener("kz-toast", show);
    return () => { window.removeEventListener("kz-toast", show); window.clearTimeout(timer); };
  }, []);
  return message ? <div className="toast" role="status">{message}</div> : null;
}
