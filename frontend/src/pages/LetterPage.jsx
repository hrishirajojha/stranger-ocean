import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { http, errMsg } from "@/lib/api";
import { sound } from "@/lib/sound";
import { LetterReader } from "@/components/LetterReader";
import { Empty } from "@/components/Page";

export default function LetterPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [letter, setLetter] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    setLetter(null); setErr(null);
    http.get(`/letters/${id}`).then(({ data }) => { setLetter(data); sound.play("paper"); }).catch((e) => setErr(errMsg(e)));
  }, [id]);

  return (
    <main data-testid="letter-page" className="px-4 pt-24 md:pt-28 pb-32 md:pb-16 min-h-[100dvh]">
      <div className="max-w-2xl mx-auto mb-5">
        <button data-testid="letter-back-button" onClick={() => (window.history.length > 2 ? navigate(-1) : navigate("/ocean"))} className="flex items-center gap-2 text-sm text-[#9CB8C5] hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>
      {err && <div className="max-w-xl mx-auto"><Empty testid="letter-not-found" title="This bottle has drifted away" body={err}><Link to="/ocean" className="btn-peach px-6 py-3 text-sm inline-block">Return to the Ocean</Link></Empty></div>}
      {letter && <LetterReader letter={letter} onChange={setLetter} onRemoved={() => navigate("/ocean")} />}
    </main>
  );
}
