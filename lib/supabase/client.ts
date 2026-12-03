import { createBrowserClient } from "@supabase/ssr";

type Turnstile = {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  execute(id: string): void;
  remove(id: string): void;
};

const FAIL = "Couldn't start a demo session. Refresh and try again.";
let inFlight: Promise<void> | null = null;

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  );
}

function getCaptchaToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    const host = document.createElement("div");
    // Offscreen, not display:none, so the widget can still run.
    host.style.cssText = "position:fixed;left:-10000px;top:0;";
    document.body.appendChild(host);
    let widgetId: string | undefined;
    let finished = false;
    const done = (fn: () => void) => {
      finished = true;
      clearTimeout(timer);
      const ts = (window as unknown as { turnstile?: Turnstile }).turnstile;
      if (widgetId && ts) ts.remove(widgetId);
      host.remove();
      fn();
    };
    const timer = setTimeout(() => done(() => reject(new Error(FAIL))), 15000);

    // The script loads async from the layout; wait for it within the same timeout.
    const start = () => {
      if (finished) return;
      const ts = (window as unknown as { turnstile?: Turnstile }).turnstile;
      if (!ts) return void setTimeout(start, 100);
      widgetId = ts.render(host, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        size: "invisible",
        execution: "execute",
        callback: (token: string) => done(() => resolve(token)),
        "error-callback": () => done(() => reject(new Error(FAIL))),
      });
      ts.execute(widgetId);
    };
    start();
  });
}

export function ensureSession(): Promise<void> {
  inFlight ??= (async () => {
    try {
      const supabase = createClient();
      const { data } = await supabase.auth.getSession();
      if (data.session) return;
      const captchaToken = await getCaptchaToken();
      const { error } = await supabase.auth.signInAnonymously({ options: { captchaToken } });
      if (error) throw error;
    } catch {
      throw new Error(FAIL);
    }
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
