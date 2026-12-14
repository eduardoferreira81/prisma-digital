// Shared between Node and a real browser. Synthetic files only.
export const stamp = '2026-12-11T21:00:00.000Z';
const bytes = text => new TextEncoder().encode(text).byteLength;

export async function nearLimit(demoData, store) {
  const data = demoData();
  data.settings.lastBackupAt = stamp;
  data.orders[0].attachments = [];
  for (let i = 0; i < 6; ++i) {
    const size = i < 5 ? store.MAX_ATTACHMENT_BYTES : store.MAX_ATTACHMENT_BYTES - 12_288;
    const content = String(i).repeat(size - 1) + 'x';
    const a=await store.readAttachment(new File([content], 'size-test-' + i + '.txt', {type:'text/plain'}));
    // Recreate the v1 legacy format fixture independently of the new binary writer.
    const array=new Uint8Array(await a.data.arrayBuffer());
    let binary='';
    for(let j=0;j<array.length;j+=0x8000)binary+=String.fromCharCode(...array.subarray(j,j+0x8000));
    data.orders[0].attachments.push({...a,data:'data:'+a.type+';base64,'+btoa(binary)});
  }
  data.orders[0].notes = '';
  // The checksum has fixed length regardless of content. Measure the same
  // JSON bytes used on disk; test includes escaping and UTF-8 expansion.
  const empty = JSON.stringify({format:'prisma-changeorder-backup',version:1,createdAt:stamp,data,checksum:'0'.repeat(64)});
  const left = store.MAX_BACKUP_BYTES - bytes(empty);
  const chars = 'é💎"\\\n';
  const per = bytes(JSON.stringify(chars)) - 2;
  if (left < per * 2) throw new Error('The fixture must leave room for multibyte text.');
  data.orders[0].notes = chars.repeat(Math.floor(left / per)) + 'z'.repeat(left % per);
  return data;
}
