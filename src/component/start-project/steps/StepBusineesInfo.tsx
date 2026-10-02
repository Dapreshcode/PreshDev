  "use client";

  import { useState } from "react";
  import {
    Mail,
    Phone,
    MessageCircle,
    Send,
    Square,
    X,
  } from "lucide-react";

  import { useProjectWizard } from "@/hooks/useProjectWizard";
  import type { PreferredContactMethod } from "@/generated/prisma/enums";
  import { COUNTRIES } from "@/data/countries";

  const CONTACT_METHODS: {
    value: PreferredContactMethod;
    label: string;
    description: string;
    icon: typeof Mail;
  }[] = [
    {
      value: "EMAIL",
      label: "Email",
      description: "We'll contact you by email.",
      icon: Mail,
    },
    {
      value: "PHONE",
      label: "Phone",
      description: "We'll call you directly.",
      icon: Phone,
    },
    {
      value: "WHATSAPP",
      label: "WhatsApp",
      description: "We'll message you on WhatsApp.",
      icon: MessageCircle,
    },
    {
      value: "FACEBOOK_MESSENGER",
      label: "Messenger",
      description: "We'll contact you on Messenger.",
      icon: Square,
    },
    {
      value: "TELEGRAM",
      label: "Telegram",
      description: "We'll message you on Telegram.",
      icon: Send,
    },
  ];

  export default function StepBusinessInfo() {
    const { data, updateField } = useProjectWizard();

    const [serviceInput, setServiceInput] = useState("");

    const addService = () => {
      const service = serviceInput.trim();

      if (!service) return;

      // Prevent duplicate services
      if (data.servicesOffered.includes(service)) {
        setServiceInput("");
        return;
      }

      updateField("servicesOffered", [
        ...data.servicesOffered,
        service,
      ]);

      setServiceInput("");
    };

    const removeService = (serviceToRemove: string) => {
      updateField(
        "servicesOffered",
        data.servicesOffered.filter(
          (service) => service !== serviceToRemove
        )
      );
    };

    const handleServiceKeyDown = (
      event: React.KeyboardEvent<HTMLInputElement>
    ) => {
      if (event.key === "Enter") {
        event.preventDefault();
        addService();
      }
    };

    const selectedCountry = COUNTRIES.find(
      (country) => country.code === data.clientCountry
    );

    const handleClientCountryChange = (
      countryCode: string
    ) => {
      const country = COUNTRIES.find(
        (item) => item.code === countryCode
      );

      if (!country) return;

      updateField("clientCountry", country.code);
      updateField(
        "clientPhoneCountryCode",
        country.dialCode
      );
    };

    return (
      <div className="space-y-8">
        {/* =====================================================
            CLIENT / CONTACT INFORMATION
        ====================================================== */}

        <section>
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-text-primary">
              Your contact information
            </h3>

            <p className="mt-1 text-sm text-text-muted">
              We&apos;ll use these details to contact you about
              your project.
            </p>
          </div>

          <div className="space-y-5">
            {/* Full name + Email */}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="clientName"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Full name
                  <span className="ml-1 text-accent">*</span>
                </label>

                <input
                  id="clientName"
                  type="text"
                  value={data.clientName}
                  onChange={(e) =>
                    updateField(
                      "clientName",
                      e.target.value
                    )
                  }
                  placeholder="Your full name"
                  autoComplete="name"
                  className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="clientEmail"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Email address
                  <span className="ml-1 text-accent">*</span>
                </label>

                <input
                  id="clientEmail"
                  type="email"
                  value={data.clientEmail}
                  onChange={(e) =>
                    updateField(
                      "clientEmail",
                      e.target.value
                    )
                  }
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            {/* Country + Phone */}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="clientCountry"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Country
                  <span className="ml-1 text-accent">*</span>
                </label>

                <select
                  id="clientCountry"
                  value={data.clientCountry}
                  onChange={(e) =>
                    handleClientCountryChange(
                      e.target.value
                    )
                  }
                  className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
                >
                  <option value="">
                    Select your country
                  </option>

                  {COUNTRIES.map((country) => (
                    <option
                      key={country.code}
                      value={country.code}
                    >
                      {country.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="clientPhone"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Phone number
                  <span className="ml-1 text-accent">*</span>
                </label>

                <div className="flex gap-2">
                  <select
                    id="clientPhoneCountryCode"
                    value={
                      data.clientPhoneCountryCode
                    }
                    onChange={(e) =>
                      updateField(
                        "clientPhoneCountryCode",
                        e.target.value
                      )
                    }
                    aria-label="Phone country code"
                    className="w-[105px] shrink-0 rounded-xl border border-border bg-surface px-3 py-3 text-sm text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
                  >
                    {COUNTRIES.map((country) => (
                      <option
                        key={`${country.code}-${country.dialCode}`}
                        value={country.dialCode}
                      >
                        {country.dialCode}
                      </option>
                    ))}
                  </select>

                  <input
                    id="clientPhone"
                    type="tel"
                    value={data.clientPhone}
                    onChange={(e) =>
                      updateField(
                        "clientPhone",
                        e.target.value
                      )
                    }
                    placeholder="801 234 5678"
                    autoComplete="tel-national"
                    className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                  />
                </div>

                {selectedCountry && (
                  <p className="mt-1.5 text-xs text-text-muted">
                    {selectedCountry.name} (
                    {selectedCountry.dialCode})
                  </p>
                )}
              </div>
            </div>

            {/* Preferred contact method */}

          {/* Preferred contact method */}

  <div>
    <div className="mb-3">
      <label className="text-sm font-medium text-text-secondary">
        Preferred contact method
        <span className="ml-1 text-accent">*</span>
      </label>

      <p className="mt-1 text-sm text-text-muted">
        How would you prefer us to contact you?
      </p>
    </div>

    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {CONTACT_METHODS.map((method) => {
        const Icon = method.icon;

        const isSelected =
          data.preferredContactMethod === method.value;

        return (
          <button
            key={method.value}
            type="button"
            onClick={() =>
              updateField(
                "preferredContactMethod",
                method.value
              )
            }
            aria-pressed={isSelected}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
              isSelected
                ? "border-accent bg-accent/10"
                : "border-border bg-surface hover:border-accent/50"
            }`}
          >
            <div
              className={`mt-0.5 shrink-0 ${
                isSelected
                  ? "text-accent"
                  : "text-text-muted"
              }`}
            >
              <Icon size={19} />
            </div>

            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  isSelected
                    ? "text-accent"
                    : "text-text-primary"
                }`}
              >
                {method.label}
              </p>

              <p className="mt-0.5 text-xs text-text-muted">
                {method.description}
              </p>
            </div>
          </button>
        );
      })}
    </div>

    {/* =====================================================
        SELECTED CONTACT METHOD DETAILS
    ====================================================== */}

    {data.preferredContactMethod && (
      <div className="mt-4 rounded-xl border border-border bg-surface p-5">
        {/* EMAIL */}

        {data.preferredContactMethod === "EMAIL" && (
          <div>
            <label
              htmlFor="preferredEmail"
              className="mb-2 block text-sm font-medium text-text-secondary"
            >
              Email address
            </label>

            <input
              id="preferredEmail"
              type="email"
              value={data.clientEmail}
              onChange={(e) =>
                updateField(
                  "clientEmail",
                  e.target.value
                )
              }
              placeholder="you@example.com"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
            />

            <p className="mt-2 text-xs text-text-muted">
              We&apos;ll use the email address you provided above.
            </p>
          </div>
        )}

        {/* PHONE */}

        {data.preferredContactMethod === "PHONE" && (
          <div>
            <label
              htmlFor="preferredPhone"
              className="mb-2 block text-sm font-medium text-text-secondary"
            >
              Phone number
            </label>

            <div className="flex gap-2">
              <select
                id="preferredPhoneCountryCode"
                value={data.clientPhoneCountryCode}
                onChange={(e) =>
                  updateField(
                    "clientPhoneCountryCode",
                    e.target.value
                  )
                }
                className="w-[105px] shrink-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
              >
                {COUNTRIES.map((country) => (
                  <option
                    key={`${country.code}-${country.dialCode}`}
                    value={country.dialCode}
                  >
                    {country.dialCode}
                  </option>
                ))}
              </select>

              <input
                type="tel"
                value={data.clientPhone}
                onChange={(e) =>
                  updateField(
                    "clientPhone",
                    e.target.value
                  )
                }
                placeholder="801 234 5678"
                className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            <p className="mt-2 text-xs text-text-muted">
              We&apos;ll use the phone number you provided above.
            </p>
          </div>
        )}

        {/* WHATSAPP */}

        {data.preferredContactMethod === "WHATSAPP" && (
          <div>
            <label
              htmlFor="whatsappNumber"
              className="mb-2 block text-sm font-medium text-text-secondary"
            >
              WhatsApp number
            </label>

            <div className="flex gap-2">
              <select
                id="whatsappCountryCode"
                value={data.whatsAppCountryCode}
                onChange={(e) =>
                  updateField(
                    "whatsAppCountryCode",
                    e.target.value
                  )
                }
                className="w-[105px] shrink-0 rounded-xl border border-border bg-background px-3 py-3 text-sm text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
              >
                {COUNTRIES.map((country) => (
                  <option
                    key={`${country.code}-${country.dialCode}`}
                    value={country.dialCode}
                  >
                    {country.dialCode}
                  </option>
                ))}
              </select>

              <input
                id="whatsappNumber"
                type="tel"
                value={data.whatsappNumber}
                onChange={(e) =>
                  updateField(
                    "whatsappNumber",
                    e.target.value
                  )
                }
                placeholder="801 234 5678"
                className="min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            <p className="mt-2 text-xs text-text-muted">
              Enter the number registered with WhatsApp.
            </p>
          </div>
        )}

        {/* FACEBOOK MESSENGER */}

        {data.preferredContactMethod ===
          "FACEBOOK_MESSENGER" && (
          <div>
            <label
              htmlFor="messengerContact"
              className="mb-2 block text-sm font-medium text-text-secondary"
            >
              Facebook profile or Messenger contact
            </label>

            <input
              id="messengerContact"
              type="text"
              value={data.messengerContact}
              onChange={(e) =>
                updateField(
                  "messengerContact",
                  e.target.value
                )
              }
              placeholder="e.g. facebook.com/yourprofile"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
            />

            <p className="mt-2 text-xs text-text-muted">
              You can provide your Facebook profile URL or
              Messenger username.
            </p>
          </div>
        )}

        {/* TELEGRAM */}

        {data.preferredContactMethod === "TELEGRAM" && (
          <div>
            <label
              htmlFor="telegramUsername"
              className="mb-2 block text-sm font-medium text-text-secondary"
            >
              Telegram username
            </label>

            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted">
                @
              </span>

              <input
                id="telegramUsername"
                type="text"
                value={data.telegramUsername.replace(
                  /^@/,
                  ""
                )}
                onChange={(e) =>
                  updateField(
                    "telegramUsername",
                    e.target.value.replace(/^@/, "")
                  )
                }
                placeholder="username"
                className="w-full rounded-xl border border-border bg-background py-3 pl-9 pr-4 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            <p className="mt-2 text-xs text-text-muted">
              Enter your Telegram username without the @.
            </p>
          </div>
        )}
      </div>
    )}
  </div>
          </div>
        </section>

        {/* =====================================================
            BUSINESS INFORMATION
        ====================================================== */}

        <section>
          <div className="mb-5">
            <h3 className="text-lg font-semibold text-text-primary">
              Business information
            </h3>

            <p className="mt-1 text-sm text-text-muted">
              Tell us a little about the business this website
              is for.
            </p>
          </div>

          <div className="space-y-6">
            {/* Business Name */}

            <div>
              <label
                htmlFor="businessName"
                className="mb-2 block text-sm font-medium text-text-secondary"
              >
                Business name
                <span className="ml-1 text-accent">*</span>
              </label>

              <input
                id="businessName"
                type="text"
                value={data.businessName}
                onChange={(event) =>
                  updateField(
                    "businessName",
                    event.target.value
                  )
                }
                placeholder="e.g. Presh Dev"
                className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Registration number + country */}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="businessRegistrationNumber"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Company registration number
                  <span className="ml-1 text-xs text-text-muted">
                    (optional)
                  </span>
                </label>

                <input
                  id="businessRegistrationNumber"
                  type="text"
                  value={
                    data.businessRegistrationNumber
                  }
                  onChange={(e) =>
                    updateField(
                      "businessRegistrationNumber",
                      e.target.value
                    )
                  }
                  placeholder="e.g. RC123456"
                  className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>

              <div>
                <label
                  htmlFor="countryOfOperation"
                  className="mb-2 block text-sm font-medium text-text-secondary"
                >
                  Country of operation
                  <span className="ml-1 text-accent">*</span>
                </label>

                <select
                  id="countryOfOperation"
                  value={data.countryOfOperation}
                  onChange={(e) =>
                    updateField(
                      "countryOfOperation",
                      e.target.value
                    )
                  }
                  className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
                >
                  <option value="">
                    Select country of operation
                  </option>

                  {COUNTRIES.map((country) => (
                    <option
                      key={country.code}
                      value={country.code}
                    >
                      {country.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Business address */}

            <div>
              <label
                htmlFor="businessAddress"
                className="mb-2 block text-sm font-medium text-text-secondary"
              >
                Business address
                <span className="ml-1 text-xs text-text-muted">
                  (optional)
                </span>
              </label>

              <textarea
                id="businessAddress"
                value={data.businessAddress}
                onChange={(e) =>
                  updateField(
                    "businessAddress",
                    e.target.value
                  )
                }
                rows={3}
                placeholder="Business address"
                className="w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Business Description */}

            <div>
              <label
                htmlFor="businessDescription"
                className="mb-2 block text-sm font-medium text-text-primary"
              >
                What does your business do?
                <span className="ml-1 text-accent">*</span>
              </label>

              <textarea
                id="businessDescription"
                rows={5}
                value={data.businessDescription}
                onChange={(event) =>
                  updateField(
                    "businessDescription",
                    event.target.value
                  )
                }
                placeholder="Briefly describe what your business does..."
                className="w-full resize-none rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>

            {/* Services Offered */}

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="servicesOffered"
                  className="text-sm font-medium text-text-primary"
                >
                  What services does your business offer?
                  <span className="ml-1 text-accent">*</span>
                </label>

                <p className="mt-1 text-sm text-text-muted">
                  Add the main services your business provides.
                </p>
              </div>

              {/* Added services */}

              {data.servicesOffered.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {data.servicesOffered.map((service) => (
                    <span
                      key={service}
                      className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-sm text-text-primary"
                    >
                      {service}

                      <button
                        type="button"
                        onClick={() =>
                          removeService(service)
                        }
                        aria-label={`Remove ${service}`}
                        className="text-text-muted transition hover:text-text-primary"
                      >
                        <X size={15} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Service input */}

              <div className="flex gap-3">
                <input
                  id="servicesOffered"
                  type="text"
                  value={serviceInput}
                  onChange={(event) =>
                    setServiceInput(event.target.value)
                  }
                  onKeyDown={handleServiceKeyDown}
                  placeholder="e.g. Web Design"
                  className="flex-1 rounded-xl border border-border bg-surface px-4 py-3 text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent focus:ring-1 focus:ring-accent"
                />

                <button
                  type="button"
                  onClick={addService}
                  disabled={!serviceInput.trim()}
                  className="rounded-xl border border-border px-5 py-3 text-sm font-medium text-text-primary transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Add
                </button>
              </div>

              <p className="text-xs text-text-muted">
                Press Enter or click Add to add a service.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }