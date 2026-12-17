/** Form aksiyonundan sonra dönülecek sayfa */
export const Back = ({ to }: { to: string }) => <input type="hidden" name="_back" value={to} />;
