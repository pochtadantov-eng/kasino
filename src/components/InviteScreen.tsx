"use client";

import { useEffect, useState } from "react";
import { REFERRAL_PERCENT, type ReferralInfo } from "@/lib/referralShared";
import { forgetAnswer, lastAnswer, loadScreen, rememberAnswer } from "@/lib/screenData";
import { SUPPORT_USERNAME } from "@/lib/withdrawTime";

const ton = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 4 });

export function InviteScreen() {
  const [info, setInfo] = useState<ReferralInfo | null>(
    () => lastAnswer<ReferralInfo>("/api/referral")?.data ?? null,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function load(method: "GET" | "POST") {
    try {
      type Reply = ReferralInfo & { error?: string };
      let ok: boolean;
      let data: Reply;
      if (method === "GET") {
        ({ ok, data } = await loadScreen<Reply>("/api/referral"));
      } else {
        forgetAnswer("/api/referral");
        const res = await fetch("/api/referral", { method, cache: "no-store" });
        ok = res.ok;
        data = (await res.json()) as Reply;
        if (ok) rememberAnswer("/api/referral", data);
      }
      if (!ok) {
        setError(
          data.error === "telegram_required"
            ? "Приглашать можно только из Telegram"
            : "Не получилось, попробуйте ещё раз",
        );
        return;
      }
      setError("");
      setInfo(data);
    } catch {
      setError("Нет связи — попробуйте ещё раз");
    }
  }

  useEffect(() => {
    void load("GET");
  }, []);

  async function create() {
    setBusy(true);
    await load("POST");
    setBusy(false);
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Не удалось скопировать — выделите ссылку вручную");
    }
  }

  function share(link: string) {
    const url = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Nova Gift")}`;
    const open = window.Telegram?.WebApp?.openTelegramLink;
    if (open) open(url);
    else window.open(url, "_blank", "noreferrer");
  }

  return (
    <section className="fade-up px-4 pb-4 pt-1">
      <h2 className="section-title">Пригласить</h2>

      <div className="ref-hero">
        <b>{REFERRAL_PERCENT}%</b>
        <span>с каждого пополнения приглашённых вами друзей</span>
      </div>

      {info?.link ? (
        <>
          <p className="ref-link">{info.link}</p>
          <div className="ref-actions">
            <button type="button" className="btn btn-soft py-3 text-sm" onClick={() => void copy(info.link!)}>
              {copied ? "Скопировано ✓" : "Скопировать"}
            </button>
            <button type="button" className="btn btn-purple py-3 text-sm" onClick={() => share(info.link!)}>
              Поделиться
            </button>
          </div>
        </>
      ) : info ? (
        <button type="button" className="btn btn-purple w-full py-3.5 text-sm" disabled={busy} onClick={() => void create()}>
          {busy ? "Создаём…" : "Создать ссылку"}
        </button>
      ) : null}

      {info ? (
        <>
          <div className="ref-stats">
            <span>
              <b>{info.invited}</b>приглашено
            </span>
            <span>
              <b>{ton(info.earned)}</b>заработано TON
            </span>
            <span>
              <b className="is-owed">{ton(info.owed)}</b>к выплате TON
            </span>
          </div>
          <p className="wd-support">
            Выплаты делаются вручную. По выплате пишите{" "}
            <a href={`https://t.me/${SUPPORT_USERNAME}`} target="_blank" rel="noreferrer">
              @{SUPPORT_USERNAME}
            </a>
          </p>
        </>
      ) : error ? null : (
        <p className="up-empty">Загрузка…</p>
      )}
      {error ? <p className="wd-error text-center">{error}</p> : null}
    </section>
  );
}
