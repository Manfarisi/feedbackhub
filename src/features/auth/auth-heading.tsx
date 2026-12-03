type AuthHeadingProps = {
  title: string;
  description?: string;
};

export function AuthHeading({ title, description }: AuthHeadingProps) {
  return (
    <div className="space-y-1.5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}