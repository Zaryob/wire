export function canAnalyzer({ href, asset, lang }) {
  const local = (en, tr) => lang === 'tr' ? tr : en;
  const headers = (...labels) => labels.map(([en, tr = en]) => `<th scope="col">${local(en, tr)}</th>`).join('');
  return `
    <p class="bus-lead">${local('Import plain candump output or a <code>candump -L</code> log. The analyzer reads the file on this device and runs without uploading the capture.', 'Düz candump çıktısını veya <code>candump -L</code> kaydını içe aktarın. Araç dosyayı bu cihazda okur ve bir sunucuya yüklemeden işler.')}</p>
    <div class="bus-input-panel">
      <label>${local('Import capture', 'Kayıt dosyası seç')} <input id="can-file" type="file" accept=".log,.txt,text/plain"></label>
      <label>${local('Teaching sample', 'Örnek kayıt')} <select id="can-sample">
        <option value="">${local('Choose a synthetic dataset', 'Sentetik bir örnek seçin')}</option>
        <option data-sample="periodic" value="${asset('bus-atlas/samples/periodic.log')}">${local('Periodicity and jitter', 'Periyot ve zamanlama sapması')}</option>
        <option data-sample="mixed" value="${asset('bus-atlas/samples/mixed.log')}">${local('Mixed formats and edge cases', 'Karma biçimler ve sınır durumları')}</option>
      </select></label>
      <button id="can-load" class="button secondary" type="button" disabled>${local('Load sample', 'Örnek kaydı aç')}</button>
    </div>
    <details class="bus-format">
      <summary>${local('Supported log formats and samples', 'Desteklenen kayıt biçimleri ve örnekler')}</summary>
      <p>${local('Compact Classical CAN, CAN FD, remote and SocketCAN error records are supported. The compact format uses three hex digits for an 11-bit ID and eight for a 29-bit ID, for example <code>(12.000001) can0 123#AABB</code>, <code>can0 00000123#R8</code> or <code>can0 123##10102</code>. Plain display records use <code>[8]</code> for Classical CAN and <code>[08]</code> for CAN FD, following can-utils’ width convention. DLC is inferred from length unless the record carries it explicitly. Plain display CAN FD omits flag values.', 'Kısa biçimdeki Klasik CAN, CAN FD, uzak istek ve SocketCAN hata kayıtları desteklenir. Bu biçim 11 bitlik kimlikler için üç, 29 bitlik kimlikler için sekiz onaltılı basamak kullanır. Örneğin <code>(12.000001) can0 123#AABB</code>, <code>can0 00000123#R8</code> ve <code>can0 123##10102</code>. can-utils kuralına göre düz çıktı Klasik CAN için <code>[8]</code>, CAN FD için <code>[08]</code> gösterir. DLC açıkça belirtilmediyse uzunluktan çıkarılır. CAN FD bayrak değerleri düz çıktıda yer almaz.')}</p>
      <p>${local('Use numeric absolute timestamps or seconds relative to a shared origin, with up to nine fractional digits. If your log uses per-record deltas, calendar dates or decorated output, recapture with <code>candump -L</code>. Records without timestamps still count. Limits are 10 MiB and 100,000 lines per import.', 'Mutlak zaman damgaları veya ortak bir başlangıca göre saniye cinsinden zaman damgaları kullanın. Kesirli kısım en fazla dokuz basamak olabilir. Kayıt satırları bir önceki satıra göre zaman farkı, takvim tarihi veya süslü çıktı kullanıyorsa <code>candump -L</code> ile yeni kayıt alın. Zaman damgası olmayan satırlar da sayılır. Bir dosya en fazla 10 MiB veya 100.000 satır olabilir.')}</p>
      <ul>
        <li><a href="${asset('bus-atlas/samples/periodic.log')}" download>${local('Download periodic.log', 'periodic.log dosyasını indir')}</a> — ${local('eleven synthetic frames with a 10 ms median and a 0.25 ms excursion on either side.', 'Ortanca aralığı 10 ms olan ve her iki yönde 0,25 ms sapma içeren on bir sentetik çerçeve.')}</li>
        <li><a href="${asset('bus-atlas/samples/mixed.log')}" download>${local('Download mixed.log', 'mixed.log dosyasını indir')}</a> — ${local('ten synthetic records and one deliberately malformed line. Includes a backwards timestamp, a tie and untimed traffic.', 'On sentetik kayıt ve kasıtlı olarak hatalı bir satır. Geri giden ve eşit zaman damgaları ile damgasız kayıtlar içerir.')}</li>
      </ul>
      <p>${local('Formats are based on', 'Biçim kaynakları')} <a href="https://github.com/linux-can/can-utils/blob/master/candump.c">can-utils candump</a> ${local('and its', 've')} <a href="https://github.com/linux-can/can-utils/blob/master/lib.c">${local('frame formatter', 'çerçeve biçimleyicisi')}</a>. ${local('See the', '')} <a href="${href('buses/can/labs', 'periodicity')}">${local('periodicity lab', 'Periyot deneyine')}</a> ${local('to record your own data.', 'bakarak kendi kaydınızı oluşturabilirsiniz.')}</p>
    </details>
    <noscript><p>${local('Enable JavaScript to analyze captures in this browser.', 'Kayıtları bu tarayıcıda incelemek için JavaScript’i etkinleştirin.')}</p></noscript>
    <p id="can-import-status" class="bus-status" role="status">${local('Choose a capture file or load a teaching sample.', 'Bir kayıt dosyası veya hazır örnek seçin.')}</p>

    <div id="can-analysis" hidden>
      <div class="bus-input-panel">
        <label>${local('Interface', 'Arayüz')} <select id="can-interface"><option value="">${local('All interfaces', 'Tüm arayüzler')}</option></select></label>
        <form id="can-filter" class="bus-filter">
          <label>${local('Hex CAN ID', 'Onaltılı CAN kimliği')} <input id="can-id" placeholder="${local('e.g. 123', 'ör. 123')}" inputmode="text" spellcheck="false" pattern="(?:0[xX])?[0-9a-fA-F]{1,8}" title="${local('Enter one to eight hexadecimal digits', 'Bir ila sekiz onaltılı basamak girin')}"></label>
          <button class="button secondary" type="submit">${local('Apply ID filter', 'Kimliğe göre filtrele')}</button>
        </form>
        <button id="can-export" class="button secondary" type="button">${local('Export analysis JSON', 'Analizi JSON olarak indir')}</button>
      </div>
      <p class="bus-hint">${local('Three digits match a standard ID. Eight match an extended ID. Other widths match the numeric ID in either format. Filter by interface to compare timestamps from one clock.', 'Üç basamak standart kimliği, sekiz basamak genişletilmiş kimliği seçer. Diğer uzunluklarda sayısal kimlik iki biçimde de aranır. Tek saate ait zaman damgalarını karşılaştırmak için arayüze göre filtreleyin.')}</p>
      <p id="can-summary" class="bus-status" role="status"></p>
      <details id="can-import-details" class="bus-format" hidden>
        <summary>${local('Import diagnostics', 'İçe aktarma ayrıntıları')}</summary>
        <ol id="can-diagnostics"></ol>
        <p id="can-diagnostics-limit"></p>
      </details>

      <section aria-labelledby="can-timeline-title">
        <h2 id="can-timeline-title">${local('Capture timeline', 'Kayıt zaman çizelgesi')}</h2>
        <p id="can-timeline-text"></p>
        <div id="can-timeline" class="bus-plot"></div>
        <details id="can-timeline-details" class="bus-format" hidden><summary>${local('Timeline bin counts', 'Zaman dilimlerine göre kayıt sayıları')}</summary>
          <div class="table-scroll" role="region" aria-label="${local('Timeline bin counts', 'Zaman dilimlerine göre kayıt sayıları')}" tabindex="0">
            <table class="bus-table"><thead><tr>${headers(['Bin start (ms)', 'Dilim başlangıcı (ms)'], ['Messages', 'Mesajlar'], ['Error records', 'Hata kayıtları'])}</tr></thead><tbody id="can-bins"></tbody></table>
          </div>
        </details>
      </section>

      <section aria-labelledby="can-streams-title">
        <h2 id="can-streams-title">${local('Message statistics by ID', 'Kimliğe göre mesaj istatistikleri')}</h2>
        <p>${local('Grouped by interface, ID format and frame type. TX and RX records in the same stream are counted together. Intervals use consecutive timestamped records in time order. Rate is interval count divided by the first-to-last timestamp span. Percentiles use nearest rank.', 'Kayıtlar arayüze, kimlik biçimine ve çerçeve türüne göre gruplanır. Bir akıştaki TX ve RX kayıtları birlikte sayılır. Aralıklar zaman sırasındaki ardışık damgalı kayıtlar arasından hesaplanır. Frekans, aralık sayısının ilk ve son zaman damgası arasındaki süreye bölümüdür. Yüzdelikler en yakın sıra yöntemiyle hesaplanır.')}</p>
        <div class="table-scroll" role="region" aria-labelledby="can-streams-title" tabindex="0">
          <table class="bus-table"><thead><tr>${headers(['Interface', 'Arayüz'], ['ID', 'Kimlik'], ['Frame', 'Çerçeve'], ['Count', 'Sayı'], ['Timed', 'Zaman damgalı'], ['Hz'], ['Mean ms', 'Ortalama ms'], ['Median ms', 'Ortanca ms'], ['Min ms', 'En az ms'], ['Max ms', 'En çok ms'], ['p95 ms'], ['p99 ms'], ['Backwards', 'Geri giden'], ['Ties', 'Eşit'], ['Plot', 'Grafik'])}</tr></thead><tbody id="can-streams"></tbody></table>
        </div>
        <div id="can-stream-pager" class="bus-pager"></div>
      </section>
      <section aria-labelledby="can-jitter-title">
        <h2 id="can-jitter-title">${local('Inter-arrival jitter', 'Mesaj aralıklarındaki sapma')}</h2>
        <p id="can-jitter-text" role="status"></p>
        <div id="can-jitter" class="bus-plot"></div>
      </section>

      <section aria-labelledby="can-records-title">
        <h2 id="can-records-title">${local('Capture records', 'Kayıttaki çerçeveler')}</h2>
        <p>${local('Records retain file order. SocketCAN error reports carry a class mask and controller-supplied diagnostic bytes. They are excluded from per-ID message statistics.', 'Kayıtlar dosyadaki sırasıyla gösterilir. SocketCAN hata kayıtları, hata sınıfı maskesini ve denetleyicinin sağladığı tanı baytlarını taşır. Kimliğe göre mesaj istatistiklerine dahil edilmezler.')}</p>
        <div class="table-scroll" role="region" aria-labelledby="can-records-title" tabindex="0">
          <table class="bus-table"><thead><tr>${headers(['Line', 'Satır'], ['Timestamp (s)', 'Zaman damgası (sn)'], ['Interface', 'Arayüz'], ['ID or error token', 'Kimlik veya hata kodu'], ['Frame', 'Çerçeve'], ['DLC'], ['Bytes', 'Bayt'], ['Payload', 'Yük'], ['Details', 'Ayrıntılar'])}</tr></thead><tbody id="can-records"></tbody></table>
        </div>
        <div id="can-record-pager" class="bus-pager"></div>
      </section>
      <p class="bus-hint">${local('Observed gaps can reflect sender behavior, filtering, buffering or capture loss. Use controller and capture diagnostics to investigate. Physical bus utilization requires additional wire-level evidence.', 'Gözlenen boşluklar gönderici davranışından, filtrelemeden, arabelleklemeden veya kayıt kaybından kaynaklanabilir. Nedenini araştırmak için denetleyici ve kayıt tanı bilgilerini inceleyin. Fiziksel veri yolu kullanımını hesaplamak için hat üzerinde ek ölçüm gerekir.')}</p>
    </div>
    <script type="module" src="${asset('bus-atlas/can-analyzer.mjs')}"></script>`;
}
