import { iptuPeriodLabels, type IptuPeriodValue } from "../../../lib/property-iptu";

export default function IptuPeriodField({ value, inputClass, labelClass }: {
  value?: IptuPeriodValue | null;
  inputClass: string;
  labelClass: string;
}) {
  return (
    <label className="flex flex-col gap-2">
      <span className={labelClass}>Periodicidade do IPTU</span>
      <select name="iptuPeriod" defaultValue={value ?? ""} className={inputClass}>
        <option value="">Não informada</option>
        {Object.entries(iptuPeriodLabels).map(([key, label]) => (
          <option key={key} value={key}>{label}</option>
        ))}
      </select>
      <span className="text-sm text-zinc-500">
        Indique se o valor informado é mensal ou anual. O valor não será convertido.
      </span>
    </label>
  );
}
