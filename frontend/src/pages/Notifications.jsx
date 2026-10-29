import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Heart, MessageCircle, Check } from "lucide-react";
import { http } from "@/lib/api";
import { useStore } from "@/lib/store";
import { Page, Empty } from "@/components/Page";

const ICON = { request: MessageCircle, reply: MessageCircle, accepted: Check, message: MessageCircle, touched: Heart };

export default function Notifications() {
  const [items, setItems] = useState(null);
  const setCounts = useStore((s) => s.setCounts);
  const counts = useStore((s) => s.counts);
  useEffect(() => {
    http.get("/notifications").then(async ({ data }) => {
      setItems(data);
      await http.post("/notifications/read-all");
      setCounts({ ...counts, unread: 0 });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Page testid="notifications-page" eyebrow="From the shore" title="Notifications" subtitle="Replies, requests and messages that washed up for you.">
      {items?.length === 0 && <Empty testid="notifications-empty" title="All quiet on the water" body="You'll be told here when someone writes back." />}
      <div className="space-y-3">
        {(items || []).map((n) => {
          const Icon = ICON[n.type] || Bell;
          return (
            <Link key={n.id} to={n.link || "/"} data-testid={`notification-${n.id}`} className={`surface-light rounded-2xl p-4 flex gap-4 items-start hover:shadow-xl transition-shadow ${n.read ? "opacity-75" : ""}`}>
              <span className="w-10 h-10 rounded-full bg-[#D99A78]/15 text-[#D99A78] flex items-center justify-center shrink-0"><Icon className="w-4 h-4" /></span>
              <div className="min-w-0">
                <p className="font-medium text-[15px] flex items-center gap-2">{n.title}{!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#D99A78]" />}</p>
                <p className="text-sm text-[#9CB8C5] mt-0.5 line-clamp-2">{n.body}</p>
                <p className="text-[11px] text-[#9CB8C5]/60 mt-1.5">{new Date(n.created_at).toLocaleString()}</p>
              </div>
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-[#9CB8C5]/70 mt-8">Manage which notifications you receive in <Link to="/settings/privacy" className="underline">Privacy settings</Link>.</p>
    </Page>
  );
}
