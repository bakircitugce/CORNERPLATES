# CORNER Pilates: Üye, Yoklama ve Gelişim Takip Sistemi

Reformer Pilates stüdyosu için ders rezervasyonu, yoklama, devamsızlık, vücut ölçüsü ve ödeme takibi yapan web uygulaması.
Teknoloji: **Next.js + Supabase**, yayın: **Vercel**. Telefona "uygulama gibi" eklenebilir (PWA).

---

## 1. Karar: Mobil uygulama mı, web sitesi mi?

**Kısa cevap: Vercel + Supabase ile web uygulaması (PWA) olarak yayına alın.** Gerekirse ileride aynı kodu App Store/Play Store uygulamasına çevirmek mümkün.

| Kriter | Mağaza uygulaması (iOS/Android) | Web uygulaması / PWA (Vercel + Supabase) |
|---|---|---|
| İlk yayına çıkış | Apple ve Google onayı gerekir, günler veya haftalar sürer | Aynı gün yayında olur |
| Yıllık sabit maliyet | Apple 99 $/yıl, Google 25 $ (bir kez) | Alan adı dışında 0 ₺'den başlar |
| Güncelleme | Her değişiklik yeniden mağaza onayına gider | Kaydettiğiniz an herkeste güncel olur |
| Üyenin kurulumu | Mağazadan indirmesi gerekir | Linki açar, "Ana Ekrana Ekle" der |
| Bakım | iOS ve Android için ayrı derlemeler gerekir | Tek kod, tek adres |
| Bildirim | Tam push bildirim | Uygulama açıkken anında bildirim olur. Tam push için ek adım gerekir (bkz. Yol Haritası) |
| Admin paneli | Ayrıca yapılması gerekir | Aynı sistemde, bilgisayardan da kullanılır |

**Neden web daha sürdürülebilir:**
- Yaklaşık 4 reformerlı bir stüdyoda aynı anda kullanan kişi sayısı en fazla birkaç yüz olur. Supabase ve Vercel bu yükü rahatça taşır.
- Ders saati, kural veya tasarım değişikliği anında herkese yansır. Mağaza onayı beklenmez.
- Tek kod tabanı olduğu için bir yazılımcıdan destek almak da kolay ve ucuz olur.
- Mağaza uygulaması gerçekten gerekirse (ör. marka görünürlüğü veya tam push bildirim için), bu proje **Capacitor** ile mağaza uygulamasına sarılabilir. Sıfırdan yazmak gerekmez.

---

## 2. Neler hazır? (İstekleriniz → karşılığı)

| İstek | Uygulamadaki karşılığı |
|---|---|
| Ders geliş/gidiş takibi, yoklama | **Admin > Yoklama** ekranı: her ders için *Geldi / Gelmedi / Mazeretli* butonları ve tek tuşla "Hepsi geldi" |
| Ayda en fazla 2 devamsızlık | Her üyede "Bu ay: 1/2" sayacı bulunur. 2'de sarı, aşınca kırmızı yanar. Admin "Devamsızlık hakkını aşanlar" filtresiyle görür |
| Vücut gelişimi | Kilo, boy, göğüs, bel, kalça, kol, bacak ve yağ oranı girilir. Üye kendi grafiğini görür (ilk ölçüme göre ±) |
| Ders saatlerini ben düzenleyeyim | **Admin > Ders Saatleri**: haftalık programı tek seferde oluşturma, tek ders ekleme, saat/süre/kişi düzenleme, silme |
| Özel şifremle aç/kapa | Admin hesabı ayrı ve şifreli. Her ders veya tüm gün tek tuşla **Açık/Kapalı** yapılır. Üyeler kapalı dersi görmez |
| Ödeme bilgisi sadece bende | Ödeme tablosu veritabanı seviyesinde kilitli. Üye kendi ödemesini bile göremez (test edildi) |
| Gelemeyen olursa "şu saat boş" bildirimi | Yoklama ekranında **"Gelemeyecek → yeri boşalt ve bildir"**. Bildirim tüm üyelerin ekranına sayfa yenilemeden düşer. İzin verilmişse telefon bildirimi de çıkar |
| Max 4 kişi | Kapasite veritabanında kilitli. İki kişi aynı anda son yeri almaya çalışsa bile 5. kişi giremez |
| Eski dosyalarımı aktarayım | **Admin > İçe Aktar**: Excel/CSV ile üyeler, beden ölçüleri ve ödemeler aktarılır |
| Kolay kullanım | Telefon numarası ile giriş, büyük butonlar, mobilde alt menü, Türkçe arayüz |

**Ek olarak:**
- Üye kendi rezervasyonunu yapabilir ve derse 12 saatten fazla varken iptal edebilir. İptal edince de "boş yer" bildirimi otomatik gider.
- Admin, istediği üyeyi kapalı derse bile elle ekleyebilir.
- Admin tek bir üyeye ya da herkese duyuru gönderebilir.
- Üye için aylık ücret tanımlanır. Liste ekranı her ay **Ödendi / Kısmi / Ödenmedi** durumunu gösterir ve önceki aylara bakılabilir.
- Her üyeye özel not alanı vardır (sakatlık, hedef vb.). Bu notu sadece admin görür.

---

## 2.1 Sürüm 2 ile gelenler

| Yenilik | Nerede |
|---|---|
| **Genel Bakış paneli** | **Admin > Genel Bakış**. Bugünkü dersler, doluluk, aktif üye, aylık devamsızlık, kullanılan telafiler ve boş yer kartları 3D ve animasyonlu gösterilir. Ayrıca *bu ay eksiksiz gelenler*, *telafi alanlar* ve üye bazında “Devamsızlık x/2 · Telafi x/2 · Kalan telafi” listesi bulunur. Önceki aylara da bakılabilir |
| **Telafi uyarısı** | Bir üye ayda **2 telafiye ulaşınca** Genel Bakış’ta yanıp sönen uyarı çıkar. Atama yaparken de uyarı verir. Kural değeri `lib/utils.ts` → `MAX_MAKEUPS` |
| **Seansa Üye Ata** | **Admin > Seanslar** sayfasının en üstü: üye, tarih, saat (doluluğuyla birlikte, örn. `08:00 - 09:00 — 2/4`), **Telafi dersi** anahtarı ve **Ata** butonu. Dolu saat seçilemez |
| **WhatsApp boşluk mesajı** | Her seans kartında **“💬 Boşluk Mesajı Oluştur”** butonu var. Hazır mesaj (“…tarihinde saat …’te X kişilik boş yer var, gelmek isteyen var mı?”) düzenlenebilir. WhatsApp’ta tek tuşla gönderilir, kopyalanabilir ya da uygulamadaki üyelere bildirim olarak da gönderilebilir |
| **Üye Ekle / Sil** | **Admin > Üyeler**: sağ üstte **＋ Üye Ekle** (pencere açılır). Her üye kartında 📏 Ölçüm, ✏️ Düzenle ve 🗑 Sil butonları var. Silmeden önce onay istenir |
| **Ölçüm çizelgesi** | 📏 ile açılır. Önce başlama tarihi ve boy, sonra ölçüm tarihi ile Kilo, Göğüs, Bel, Kalça, Basen, Sağ/Sol Bacak ve Sağ/Sol Kol girilir. Geçmiş tabloda her ölçümün bir öncekine göre ▼/▲ farkı ve toplam cm / kg değişimi görünür |
| **3D gelişim raporu** | Ölçüm çizelgesinin altında: **✨ Rapor linki oluştur → WhatsApp ile gönder**. Üye linki açınca kendi ölçülerine göre şekillenmiş, döndürülebilir 3D bir beden görür. “Önce → Şimdi” animasyonu oynar, her bölgenin üstünde “Bel −6,0 cm” gibi etiketler, toplam incelme sayacı ve ölçüm yolculuğu grafikleri bulunur. Üye kendi ekranından da **🎬 3D gelişimimi izle** ile açabilir |
| **Kazanç (ek şifre: 2331)** | **Admin > Kazanç** sayfası 3D tuş takımıyla açılır ve 30 dakika açık kalır. Bu ayın tahsilatı, beklenen tutar, tahsil oranı, bekleyen alacak, son 12 ayın 3D sütun grafiği, ödeme yöntemleri ve **üye fiyatları** burada görünür. Fiyatlar buradan değiştirilir ve tek tıkla “Ödendi” işaretlenir |
| **Yönetici girişi** | Kullanıcı adı **admin** ve yönetici şifresi ile girilir. Şifre en az 6 karakter olmalı. **Genel Bakış → 🔐 Yönetici şifremi değiştir** bölümünden değiştirilir |
| **Otomatik üye şifresi** | Yeni üye eklenirken ya da Excel’den aktarılırken her üyeye **6 haneli rastgele şifre** oluşturulur. Üye kartındaki **🔑** ile istenildiği zaman yeni şifre üretilir. Şifre “WhatsApp’la gönder” butonuyla giriş linki ve telefon numarasıyla birlikte üyeye tek tuşla gönderilir |
| **Ders paketi** | Üyeye paket tanımlanır (örn. 8 ders). Yoklamada **Geldi** işaretlenen her ders 1 düşer, **Gelmedi** düşmez ve devamsızlık sayılır. Kalan ders üye kartlarında, Seanslar ekranında, Seansa Üye Ata listesinde ve üyenin kendi ekranında görünür. Paketi biten üye kendi kendine rezervasyon yapamaz, yönetici yine de atayabilir. Kurulum için `supabase/03-ders-paketi.sql` bir kez çalıştırılır |
| **Fiyatlar gizli** | Üye fiyatları ve ödemeler kilit açılmadan **hiçbir ekranda görünmez** (üye detayında da şifre sorulur) |

**Şifreyi değiştirmek için:** Vercel > Settings > Environment Variables bölümüne `FINANCE_PIN=yeni_sifre` ekleyip Redeploy deyin. Eklenmezse varsayılan şifre `2331` olur.

**Telafi nasıl sayılır?** Admin, Seansa Üye Ata’da “Telafi dersi” açıkken atama yaptığında o ders telafi sayılır. Sayaç ders tarihinin ayına göre tutulur ve her ay sıfırlanır. Kullanılmayan hak sonraki aya devretmez. 2’ye ulaşınca uyarı çıkar, istenirse yine atanabilir.

**3D rapor linki güvenli mi?** Link tahmin edilemeyecek kadar uzun ve rastgeledir, arama motorlarına kapalıdır. Linki bilen kişi sadece o üyenin adını ve ölçülerini görür. Telefon ve ödeme bilgisi linkte yoktur. Link yayılırsa “↻ Yeni link” ile yenisini gönderin. Eski linki iptal etmek için Supabase’de `progress_shares` tablosundan o satırı silin.

> **Önceki sürümü kurduysanız:** `supabase/schema.sql` dosyasını SQL Editor’de **yeniden çalıştırmanız yeterli**. Dosya mevcut verilere dokunmadan yeni sütunları ve tabloları ekler.

---

## 3. Kurallar (nasıl çalışır?)

| Kural | Değer | Nerede değiştirilir |
|---|---|---|
| Aylık devamsızlık hakkı | 2 | `lib/utils.ts` → `MAX_ABSENCES` |
| Aylık telafi hakkı (uyarı sınırı) | 2 | `lib/utils.ts` → `MAX_MAKEUPS` |
| Ders kapasitesi | en fazla 4 | `lib/utils.ts` → `MAX_CAPACITY` ve `schema.sql` (`capacity between 1 and 4`) |
| Üyenin uygulamadan iptal süresi | dersten 12 saat öncesine kadar | `lib/utils.ts` → `CANCEL_HOURS` **ve** `schema.sql` içindeki `interval '12 hours'` |

**Devamsızlık neye göre sayılır?**
- Yoklamada **"Gelmedi"** işaretlenen ders sayılır.
- Admin "Gelemeyecek" derken **"Devamsızlık say"** kutusunu işaretlerse sayılır (geç haber veren için).
- Zamanında (12 saatten önce) iptal edilen ders veya "Mazeretli" işaretlenen ders **sayılmaz**.
- Sayım ders tarihine göre takvim ayı bazında yapılır ve her ayın 1'inde sıfırlanır.

> Hak aşıldığında sistem üyeyi **otomatik engellemez**, sadece kırmızı uyarı verir. Böylece ücret alma veya hak düşme kararı sizde kalır. Otomatik engel isterseniz `book_slot` fonksiyonuna tek bir kontrol eklemek yeterli.

---

## 4. Mimari

```
Telefon / Bilgisayar (tarayıcı veya ana ekrana eklenmiş PWA)
        │
        ▼
   Vercel (Next.js 15)  ── sunucu tarafı sayfalar + form işlemleri
        │
        ▼
   Supabase
   ├─ Auth: telefon numarası + şifre ile giriş
   ├─ Postgres: tüm veriler + satır bazlı güvenlik (RLS)
   └─ Realtime: "boş yer" bildirimleri anında
```

**Veritabanı tabloları** (`supabase/schema.sql`):

| Tablo | İçerik | Kim görür |
|---|---|---|
| `profiles` | Ad, telefon, rol (admin/üye), aktif mi, aylık ücret, özel not | Üye kendini görür, admin herkesi |
| `class_slots` | Ders saati, süre, kapasite, açık/kapalı | Herkes (kapalılar üyeye gösterilmez) |
| `bookings` | Rezervasyon + yoklama durumu | Üye kendininkini görür, admin hepsini |
| `payments` | Tutar, tarih, dönem, yöntem | **Sadece admin** (+ ek şifre) |
| `progress_shares` | 3D rapor linkleri | Sadece admin oluşturur |
| `measurements` | Beden ölçüleri | Üye kendininkini görür, admin hepsini |
| `notifications` | "Boş yer" ve duyurular | Herkes / hedeflenen üye |

**Üye girişi nasıl çalışır?** Üye sadece telefon numarasını ve şifresini yazar. Sistem arka planda bunu `5321112233@uye.cornerpilates.app` gibi bir hesaba çevirir. Üyenin e-postası olması gerekmez ve SMS ücreti ödenmez. Admin ise kendi e-postası ve güçlü bir şifreyle girer.

**Klasör yapısı:**
```
app/
  giris/              Giriş ekranı
  uye/                Üye ekranı (rezervasyon, devamsızlık, gelişim, bildirim)
  admin/              Genel Bakış (yönetici paneli)
  admin/seanslar/     Yoklama + Seansa Üye Ata + WhatsApp boşluk mesajı
  admin/kazanc/       Şifreli kazanç & fiyatlar
  gelisim/[token]/    WhatsApp ile gönderilen 3D gelişim raporu
  uye/gelisim/        Üyenin kendi 3D raporu
  admin/dersler/      Ders saatleri yönetimi
  admin/uyeler/       Üye listesi + [id] üye detayı (ölçü, ödeme, şifre)
  admin/ice-aktar/    Excel/CSV içe aktarma
  admin/actions.ts    Tüm admin işlemleri
components/           Ortak parçalar (Body3D = 3D beden modeli, ProgressReport, MeasureSheet, AssignPanel, GapMessage, PinPad…)
lib/finance.ts        Kazanç şifresi kontrolü
lib/                  Supabase bağlantısı, yetki kontrolü, tarih/telefon yardımcıları
supabase/schema.sql   Veritabanı + güvenlik kuralları + fonksiyonlar
```

---

## 5. Kurulum (adım adım, yaklaşık 30 dakika)

### 5.1 Supabase (veritabanı)
1. https://supabase.com adresinde hesap açın ve **New project** deyin.
   - Proje adı: `corner-pilates`
   - Bölge: **Central EU (Frankfurt)**. Türkiye'ye en yakın bölge bu ve veriler AB'de kalır.
   - Güçlü bir veritabanı şifresi belirleyin ve saklayın.
2. Sol menüden **SQL Editor > New query** açın. `supabase/schema.sql` dosyasının **tamamını** yapıştırıp **Run** deyin.
3. **Authentication > Sign In / Providers > Email** bölümünde:
   - **"Allow new users to sign up" → KAPALI** yapın. Bu çok önemli: kapatmazsanız yabancılar kendi kendine hesap açabilir. Üyeleri siz ekleyeceksiniz.
   - "Confirm email" ayarı önemli değil, çünkü üyeler onaylı olarak açılır.
4. **Kendi admin hesabınızı açın:** **Authentication > Users > Add user > Create new user**. E-postanızı ve güçlü bir şifre girin, "Auto Confirm User" seçeneğini işaretleyin.
5. Tekrar **SQL Editor**'e gidip şunu çalıştırın (e-postayı kendinizinkiyle değiştirin):
   ```sql
   update public.profiles set role = 'admin', full_name = 'Adınız Soyadınız'
   where id = (select id from auth.users where email = 'sizin@mailiniz.com');
   ```
6. **Project Settings > API** sayfasından 3 değeri not edin:
   - `Project URL`
   - `anon` / `publishable` key
   - `service_role` / `secret` key → **GİZLİ**. Kimseyle paylaşmayın, ekran görüntüsü atmayın.

### 5.2 Kodu GitHub'a koyun
1. https://github.com adresinde hesap açın ve **New repository** ile `corner-pilates` adında **Private** bir depo oluşturun.
2. Bu klasörü yükleyin. En kolay yol GitHub Desktop, ya da terminalden:
   ```bash
   git init && git add . && git commit -m "ilk sürüm"
   git branch -M main
   git remote add origin https://github.com/KULLANICI/corner-pilates.git
   git push -u origin main
   ```

### 5.3 Vercel (yayın)
1. https://vercel.com adresine GitHub ile giriş yapın. **Add New > Project** ile `corner-pilates` deposunu seçin.
2. **Environment Variables** bölümüne 3 değişkeni ekleyin:
   | Ad | Değer |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role / secret key |
   | `FINANCE_PIN` (isteğe bağlı) | Kazanç ekranı şifresi. Eklenmezse `2331` olur |
3. **Deploy** deyin. 1-2 dakika sonra `corner-pilates.vercel.app` gibi bir adres alırsınız.
4. (Önerilir) Kendi alan adınızı bağlayın: Vercel > Project > **Settings > Domains** > `uye.cornerpilates.com` gibi bir adres ekleyin ve DNS'e verilen kaydı girin.

### 5.4 İlk kullanım
1. Siteyi açın ve e-postanızla giriş yapın. Admin paneline düşersiniz.
2. **Ders Saatleri > Haftalık program oluştur:** günleri ve saatleri seçin (ör. `09:00, 10:00, 18:00, 19:00`). 4 haftalık program tek tıkla oluşur.
3. **İçe Aktar** ile eski üye listenizi yükleyin, ya da **Üyeler > Yeni üye ekle** ile tek tek ekleyin.
4. Üyelere siteyi, telefon numaralarını ve şifrelerini iletin. Şifre girilmezse varsayılan şifre **telefonun son 6 hanesidir**. Üye girdikten sonra kendi şifresini değiştirebilir.

### 5.5 Bilgisayarda deneme (isteğe bağlı)
```bash
cp .env.example .env.local   # içine Supabase değerlerini yazın
npm install
npm run dev                  # http://localhost:3000
```

---

## 6. Günlük kullanım

### Admin (siz)
| Ne zaman | Ne yapılır |
|---|---|
| Ders başında | **Seanslar** ekranında üyenin adına dokunup gelenlere *Geldi* deyin. Herkes geldiyse **"Hepsi geldi ✓"** butonu yeterli |
| Biri "gelemeyeceğim" derse | İsmin altındaki **"Gelemeyecek → yeri boşalt ve bildir"** linkine basın. Geç haber verdiyse "Devamsızlık say" kutusunu işaretleyin. Tüm üyelere "boş yer" bildirimi gider |
| Haber vermeden gelmeyen olursa | *Gelmedi* butonuna basın. Devamsızlık sayacına işlenir |
| Tatil / kapalı gün | **Ders Saatleri** > ilgili günde **"Tüm günü kapat"** |
| Ödeme alınca | **Kazanç** (şifre 2331) > üyenin satırında **“Ödendi yap”** |
| Telafi verirken | **Seanslar > Seansa Üye Ata** > “Telafi dersi” anahtarını açıp **Ata** |
| Boş yer kalınca | Seans kartında **💬 Boşluk Mesajı Oluştur > WhatsApp’ta Gönder** |
| Ölçüm günü | **Üyeler** > üye kartında **📏** > değerleri yazıp **＋ Ölçüm Ekle**. Ardından **3D rapor linkini** WhatsApp ile gönderin |
| Ay sonu kontrolü | **Genel Bakış**: eksiksiz gelenler, telafi uyarıları, devamsızlık listesi. **Kazanç**: bekleyen alacak |

### Üye
- Telefon numarası ve şifre ile giriş yapar.
- Ana ekranda bu ayki devamsızlık durumunu (ör. 1/2), yaklaşan dersini ve bildirimleri görür.
- **Ders saatleri** bölümünden boş yer olan derse "Rezerve et" der. Dolu sayısı çubuklarla gösterilir.
- **Vücut gelişimim** bölümünde grafikler ve tüm ölçümler yer alır.
- **Ders geçmişim** bölümünde hangi derse geldiği veya gelmediği görünür.
- **Telefonda uygulama gibi kullanmak için:**
  - iPhone: Safari'de Paylaş > **Ana Ekrana Ekle**
  - Android: Chrome menüsü > **Ana ekrana ekle / Uygulamayı yükle**

---

## 7. Eski dosyaları içe aktarma

**Admin > İçe Aktar** sayfasında **sırayla** şu adımları izleyin:

1. **Üyeler:** `Ad Soyad, Telefon, Şifre, Aylık Ücret, Notlar`
2. **Vücut ölçüleri:** `Telefon, Ad Soyad, Tarih, Kilo, Göğüs, Bel, Kalça, Basen, Sağ Bacak, Sol Bacak, Sağ Kol, Sol Kol, Not`. Eski dosyada tek bir “Kol” veya “Bacak” sütunu varsa sağ ve sol tarafa aynı değer yazılır
3. **Ödemeler:** `Telefon, Ad Soyad, Tarih, Tutar, Dönem, Yöntem, Not`

İpuçları:
- Her bölümde **"Örnek şablonu indir"** butonu var. Elinizdeki veriyi bu şablona kopyalamak en garantili yoldur.
- Başlıkların birebir aynı olması gerekmez. *Tel, GSM, Cep, Ağırlık, Basen, Uyluk, Ödeme şekli* gibi farklı yazımlar da tanınır.
- Tarih `15.09.2026`, `15/09/2026` veya `2026-09-15` biçiminde olabilir. Sayılarda virgül kullanılabilir (`68,5`, `4.500,00`).
- Üye önce **telefonla**, telefon yoksa **ad soyad** ile eşleştirilir. Aynı isimde iki üye varsa güvenlik için isimle eşleştirme yapılmaz.
- Aktarım sonunda hangi satırların neden atlandığı listelenir. Düzeltip sadece o satırları tekrar yükleyebilirsiniz.
- Aynı üye dosyasını iki kez yüklemek kopya üye oluşturmaz, bilgileri günceller. **Ölçüm ve ödeme dosyalarını ise iki kez yüklemeyin**, kayıtlar çift olur.
- Kâğıt veya defterdeki kayıtları önce Excel'e geçirin. Fotoğraf kullanacaksanız tabloya döktürüp şablon biçimine getirin.

---

## 8. Maliyet (tahmini)

> Fiyatlar bu dokümanın yazıldığı tarihe göredir ve değişebilir. Güncel fiyatları supabase.com/pricing ve vercel.com/pricing adreslerinden kontrol edin.

| Kalem | Başlangıç | Önerilen (işletme olarak) |
|---|---|---|
| Supabase | Free: birkaç yüz üye için fazlasıyla yeterli | **Pro (~25 $/ay):** günlük otomatik yedek. Ücretsiz projeler uzun süre kullanılmazsa duraklatılabilir |
| Vercel | Hobby (ücretsiz) | Vercel'in ücretsiz planı **ticari olmayan** kullanım içindir. İşletme için **Pro (~20 $/ay)** kurallara uygun seçenektir |
| Alan adı | `.com` yıllık ~10-15 $ | |
| **Toplam** | Deneme için 0 ₺ | Yaklaşık 45 $/ay + alan adı |

Mağaza uygulamasıyla karşılaştırıldığında yine ucuz kalır, çünkü ayrı geliştirme, Apple ücreti ve iki platform bakımı gerekmez.

---

## 9. Güvenlik ve KVKK

- **Satır bazlı güvenlik (RLS):** Kurallar veritabanında tanımlı. Biri tarayıcıyı kurcalasa bile başkasının verisine veya ödemelere erişemez. Üyenin kendini admin yapamadığı da test edildi.
- **`SUPABASE_SERVICE_ROLE_KEY`** sadece Vercel'de, sunucu tarafında durur. Asla kodun içine yazmayın ve kimseyle paylaşmayın.
- **KVKK:** Vücut ölçüleri ve sağlık notları (ör. "bel fıtığı") **özel nitelikli kişisel veri** sayılabilir. Bu nedenle:
  - Üyeden **açık rıza** alın, ayrıca bir **aydınlatma metni** imzalatın veya onaylatın.
  - Supabase bölgesini AB (Frankfurt) seçin.
  - Ayrılan üyeleri "pasif" yapın. Silme talebi gelirse üye detayındaki **Sil** butonu tüm verilerini kalıcı siler.
  - Kesin uyum için bir hukukçuya danışmanızı öneririm. Bu doküman hukuki tavsiye değildir.
- **Yedek:** Pro planda otomatik yedek alınır. Ücretsiz planda ayda bir Supabase > Database > Backups bölümünden veya tabloları CSV olarak dışa aktararak elle yedek alın.

---

## 10. Yol haritası (sonraki adımlar)

| Özellik | Fayda | Zorluk |
|---|---|---|
| **Web Push bildirimi** (service worker + VAPID) | "Boş yer" bildirimi uygulama kapalıyken de telefona düşer | Orta |
| **WhatsApp/SMS bildirimi** (Netgsm, İleti Merkezi vb.) | Ders hatırlatma, boş yer duyurusu | Orta, mesaj başı ücretli |
| **Bekleme listesi** | Dolu derse sıraya girme, yer açılınca ilk sıradakine otomatik atama | Orta |
| **Paket / ders kredisi** (8'li, 12'li paket) | Kalan ders hakkı otomatik düşer | Orta |
| **Hak aşımında otomatik engel** | 3. devamsızlıktan sonra rezervasyonu kapatma | Kolay |
| **Ölçüm fotoğrafı** (önce/sonra) | Supabase Storage ile | Kolay |
| **Mağaza uygulaması** (Capacitor) | App Store / Play Store'da "CORNER Pilates" | Orta, mevcut kod kullanılır |
| **Çoklu eğitmen** | Eğitmen rolü, sadece kendi derslerinde yoklama | Orta |

---

## 11. Sorun giderme

| Sorun | Çözüm |
|---|---|
| "SUPABASE_SERVICE_ROLE_KEY tanımlı değil" | Vercel > Settings > Environment Variables'a ekleyin ve **Redeploy** deyin |
| Admin girişinden sonra üye ekranı açılıyor | 5.1'deki `update ... role = 'admin'` sorgusu çalıştırılmamış veya e-posta yanlış yazılmış |
| Üye "şifre hatalı" diyor | Admin > Üyeler > üye > **Şifre sıfırla**. Telefonun doğru kayıtlı olduğunu kontrol edin |
| Bildirimler anında gelmiyor | Supabase > Database > Publications > `supabase_realtime` içinde `notifications` tablosunun olduğunu kontrol edin. Sayfa yenilenince bildirim zaten görünür |
| Saatler 3 saat kayık görünüyor | Kod Türkiye saatine (UTC+3) göre çalışır. Veritabanına elle kayıt girdiyseniz saat dilimini `+03:00` ile yazın |
| Yabancı biri kayıt olmuş | 5.1 adım 3: "Allow new users to sign up" kapatılmamış. Kapatın ve o kullanıcıyı silin |
