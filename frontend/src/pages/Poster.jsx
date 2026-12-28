import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Loading, Note } from '../components/ui';
import { useGet } from '../lib/crowd';

// A4 sheet for the gate. Always black on white, so that it prints and scans well.
const Poster = () => {
  const { id } = useParams();
  const { data, error } = useGet(`/destinations/${id}`);
  const d = data?.destination;
  const link = `${window.location.origin}/now/${id}`;
  const local = /^(localhost|127\.|\[::1\])/.test(window.location.host);
  if (!d) return <div className="page">{error ? <Note>{error}</Note> : <Loading />}</div>;
  return (
    <div className="page !max-w-2xl print:!p-0">
      <div className="print:hidden space-y-4">
        <Link to="/admin/reports?tab=taps" className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-slate-600 hover:text-slate-900"><ArrowLeft className="w-4 h-4" />Crowd now</Link>
        {local && <Note>This code only works on this computer. Put the website online, then print from there.</Note>}
        <button type="button" className="btn" onClick={() => window.print()}><Printer className="w-4 h-4" />Print</button>
      </div>
      <section aria-label="Poster" className="bg-white text-black rounded-2xl p-8 sm:p-12 text-center space-y-6">
        <p className="text-xl font-semibold">{d.name}</p>
        <div className="space-y-2"><h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight">How busy is it now?</h1><p lang="ta" className="text-2xl font-bold">இங்கு இப்போது கூட்டம் எப்படி உள்ளது?</p></div>
        <QRCodeSVG value={link} size={320} marginSize={4} level="M" title={`QR code for ${link}`} className="mx-auto w-full max-w-[320px] h-auto" />
        <div className="space-y-2"><p className="text-2xl font-bold">Scan and tap once. Help the next visitor.</p><p lang="ta" className="text-xl">ஸ்கேன் செய்து ஒரு முறை தட்டவும்.</p><p className="text-lg">No app. No account.</p></div>
        <p className="text-sm break-all">{link}</p>
      </section>
    </div>
  );
};
export default Poster;
