import { ImportClient } from "./ImportClient";

export default function ImportPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">Eski kayıtları içe aktar</h1>
        <p className="muted">Excel’de tuttuğun üye listesi, beden ölçüleri ve ödemeleri tek seferde sisteme al. Sıra: önce üyeler, sonra ölçüler ve ödemeler.</p>
      </div>
      <ImportClient />
    </div>
  );
}
