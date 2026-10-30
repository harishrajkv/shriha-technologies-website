"use client";

import { FormEvent, useState } from "react";

export default function QuoteRequestForm() {
  const [message, setMessage] = useState("");

  function prepareEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "");
    const email = String(formData.get("email") ?? "");
    const organisation = String(formData.get("organisation") ?? "");
    const service = String(formData.get("service") ?? "");
    const details = String(formData.get("details") ?? "");
    const subject = `Project enquiry from ${name}`;
    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Organisation: ${organisation || "Not provided"}`,
      `Service of interest: ${service || "Not specified"}`,
      "",
      "Project details:",
      details,
    ].join("\n");

    setMessage("Your email app should open with your request ready. Send it there to submit your enquiry.");
    window.location.href = `mailto:info@shrihatechnologies.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <form className="quote-form" onSubmit={prepareEmail}>
      <div className="form-field">
        <label htmlFor="quote-name">Your name *</label>
        <input autoComplete="name" id="quote-name" name="name" placeholder="Name" required />
      </div>
      <div className="form-field">
        <label htmlFor="quote-email">Work email *</label>
        <input autoComplete="email" id="quote-email" name="email" placeholder="you@company.com" required type="email" />
      </div>
      <div className="form-field">
        <label htmlFor="quote-organisation">Organisation</label>
        <input autoComplete="organization" id="quote-organisation" name="organisation" placeholder="Company or organisation" />
      </div>
      <div className="form-field">
        <label htmlFor="quote-service">Service of interest</label>
        <select defaultValue="" id="quote-service" name="service">
          <option value="">Choose a service</option>
          <option>IT consulting</option>
          <option>Software development</option>
          <option>Cloud solutions</option>
          <option>Cybersecurity</option>
          <option>Data &amp; analytics</option>
          <option>Managed IT projects</option>
          <option>Something else</option>
        </select>
      </div>
      <div className="form-field form-field-wide">
        <label htmlFor="quote-details">Tell us about your project *</label>
        <textarea id="quote-details" name="details" placeholder="What are you looking to achieve?" required />
      </div>
      <p className="form-note">
        Submitting opens your email app with these details. Your information is not stored on this website.
      </p>
      <button className="button button-primary form-submit" type="submit">
        Prepare your enquiry <span aria-hidden="true">↗</span>
      </button>
      {message && <p aria-live="polite" className="form-status" role="status">{message}</p>}
    </form>
  );
}
