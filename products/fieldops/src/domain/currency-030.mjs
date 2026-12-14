// One ISO currency per workspace. Legacy *Cents fields are exact minor units.
export const workspaceCurrencies = Object.freeze({
  USD:2, EUR:2, GBP:2, BRL:2, CAD:2, AUD:2, CHF:2, JPY:0, KRW:0, CLP:0,
  KWD:3, BHD:3, JOD:3, OMR:3, TND:3,
});
export const isWorkspaceCurrency = code => typeof code==='string' && Object.hasOwn(workspaceCurrencies,code);
export function currencyExponent(code) {
  if(!isWorkspaceCurrency(code)) throw new Error('Choose a supported operational currency.');
  return workspaceCurrencies[code];
}
function exactMinor(value) {
  if(typeof value==='bigint') return value;
  if(Number.isSafeInteger(value)) return BigInt(value);
  throw Error('Expected an exact integer amount in minor units.');
}
export function parseMinor(input,code='USD') {
  const decimals=currencyExponent(code);
  if(typeof input!=='string')throw Error('Enter an amount as text.');
  const match=/^(-?)([0-9]{1,16})(?:\.([0-9]{1,3}))?$/.exec(input);
  if(!match || (match[3]?.length??0)>decimals)
    throw Error(decimals===0 ? 'Enter a whole amount in '+code+', without commas.' :
      'Enter an amount in '+code+' with at most '+decimals+' decimal places, without commas.');
  const v=BigInt(match[2])*10n**BigInt(decimals)+BigInt((match[3]??'').padEnd(decimals,'0')||'0');
  if(v>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Amount exceeds the supported exact range.');
  return match[1]&&v!==0n?-Number(v):Number(v);
}
function minorParts(value,code) {
  const size=currencyExponent(code),n=exactMinor(value),negative=n<0n,abs=negative?-n:n,base=10n**BigInt(size);
  return {negative,whole:abs/base,fraction:size?String(abs%base).padStart(size,'0'):''};
}
export function editMinor(value,code='USD') {
  if(value==null)return '';
  const {negative,whole,fraction}=minorParts(value,code);
  return (negative?'-':'')+String(whole)+(fraction?'.'+fraction:'');
}
const formatters=new Map();
export function formatMinor(value,code='USD') {
  if(value==null)return '—';
  const {negative,whole,fraction}=minorParts(value,code), exponent=fraction.length;
  if(!formatters.has(code))formatters.set(code,new Intl.NumberFormat('en-US',{
    style:'currency',currency:code,minimumFractionDigits:exponent,maximumFractionDigits:exponent,
  }));
  // Intl accepts BigInt whole amounts. Substitute the exact stored fraction;
  // no floating division, including negative amounts below one major unit.
  const n=negative?(whole===0n?-0:-whole):whole;
  return formatters.get(code).formatToParts(n).map(x=>x.type==='fraction'?fraction:x.value).join('');
}
export function workspaceHasMoney(state) {
  if(!state)return false;
  const pending=[];
  for(const [key,value] of Object.entries(state)) {
    if(key==='settings')pending.push(value?.estimatePackages);
    else if(Array.isArray(value)&&key!=='attachments')pending.push(value);
  }
  while(pending.length) {
    const v=pending.pop();
    if(v===null||typeof v!=='object')continue;
    for(const [k,val] of Object.entries(v)){
      if(k.endsWith('Cents')&&val!=null)return true;
      if(val&&typeof val==='object')pending.push(val);
    }
  }
  return false;
}
export function assertCurrencyChange(state,next) {
  currencyExponent(next);
  if(state?.settings?.currency!==next&&workspaceHasMoney(state))
    throw Error('A workspace with financial records cannot change currency. Use an empty workspace or a backup in the same currency.');
}
