type PortalSetupNoticeProps = {
  message: string;
};

export default function PortalSetupNotice({ message }: PortalSetupNoticeProps) {
  return (
    <section className="portal-setup-notice">
      <p className="eyebrow">Portal setup required</p>
      <h1>Secure access is not available yet.</h1>
      <p>{message}</p>
      <p>
        Configure the approved local environment and apply the database
        migrations before opening the portal.
      </p>
    </section>
  );
}
