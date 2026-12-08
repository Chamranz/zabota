import {
  VISIBILITY_MATRIX,
  VISIBILITY_ROLES,
  visibilityValue,
} from "@/content/visibility";

/**
 * Матрица «Кто что видит».
 * На мобильном — карточки с текстовыми подписями, на широком экране — таблица.
 * Смысл никогда не передаётся только цветом.
 */
export function VisibilityMatrix() {
  return (
    <section aria-labelledby="visibility-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h2 id="visibility-title" className="text-2xl">
          Кто что видит
        </h2>
        <p className="text-sm text-brand-indigo/70">
          Правила одинаковы для всех. Руководитель видит цвета и средние только под
          псевдонимами и только при 2 и более ответивших. Имя он увидит, лишь если ты
          сам откроешь его в сигнале помощи.
        </p>
      </div>

      <ul className="flex flex-col gap-3 md:hidden">
        {VISIBILITY_MATRIX.map((row) => (
          <li
            key={row.key}
            className="rounded-lg bg-brand-surface p-4 shadow-[var(--shadow-card)]"
          >
            <h3 className="text-base">{row.data}</h3>
            <dl className="mt-3 flex flex-col gap-2 text-sm">
              {VISIBILITY_ROLES.map((role) => (
                <div key={role.key} className="flex items-start justify-between gap-3">
                  <dt className="text-brand-indigo/60">{role.label}</dt>
                  <dd className="max-w-[60%] text-right">{visibilityValue(row, role.key)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg bg-brand-surface shadow-[var(--shadow-card)] md:block">
        <table className="w-full border-collapse text-left text-sm">
          <caption className="sr-only">Кто что видит</caption>
          <thead>
            <tr className="border-b border-brand-indigo/10">
              <th scope="col" className="px-4 py-3 font-medium">
                Данные
              </th>
              {VISIBILITY_ROLES.map((role) => (
                <th key={role.key} scope="col" className="px-4 py-3 font-medium">
                  {role.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VISIBILITY_MATRIX.map((row) => (
              <tr
                key={row.key}
                className="border-b border-brand-indigo/5 align-top last:border-0"
              >
                <th scope="row" className="px-4 py-3 font-medium">
                  {row.data}
                </th>
                {VISIBILITY_ROLES.map((role) => (
                  <td key={role.key} className="px-4 py-3 text-brand-indigo/80">
                    {visibilityValue(row, role.key)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
