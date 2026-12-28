import type { Metadata } from "next";
import { ContactLink, LegalList, LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service — dinnerclub",
  description: "The ground rules for using dinnerclub.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro="dinnerclub is a free hobby project for planning dinners with friends. By using it, you agree to these terms. If you don't agree, please don't use it."
    >
      <LegalSection title="Your account">
        <p>
          You must be at least 13 to use dinnerclub. Use an email address you control, keep your password
          to yourself, and tell us if you think someone else has used your account.
        </p>
      </LegalSection>

      <LegalSection title="Be a good guest">
        <p>Please don&apos;t:</p>
        <LegalList
          items={[
            "Harass people, pretend to be someone else, or post anything illegal or hateful.",
            "Send invitations to people who wouldn't want them.",
            "Try to get into clubs, dinners or accounts that aren't yours.",
            "Overload the app, copy its data in bulk, or interfere with how it works.",
          ]}
        />
      </LegalSection>

      <LegalSection title="What you add">
        <p>
          Your comments, ratings, photos and suggestions stay yours. You let us store them and show them
          to the people described in our{" "}
          <a href="/privacy" className="text-citrus-dark font-semibold hover:underline">Privacy Policy</a>,
          only so the app can work. Only add things you have the right to share.
        </p>
      </LegalSection>

      <LegalSection title="Clubs and hosts">
        <p>
          Club owners can manage members, and a club&apos;s main owner can delete it, which also deletes its
          dinners. Hosts and club owners can cancel dinners.
        </p>
      </LegalSection>

      <LegalSection title="Restaurants and reservations">
        <p>
          dinnerclub helps your group decide and keep track. It does not book tables, take payments or
          run any restaurant. Bookings, deposits and cancellation fees are between you and the restaurant
          or booking service. Restaurant details come from other sources and can be wrong, so check before you go.
        </p>
      </LegalSection>

      <LegalSection title="Allergies and dietary needs">
        <p>
          Dietary information in the app is only a helpful note for your group. It is not sent to
          restaurants and may be incomplete. Always tell the restaurant about an allergy yourself.
        </p>
      </LegalSection>

      <LegalSection title="Meeting up">
        <p>
          You decide who to eat with. We don&apos;t check who people are, and we aren&apos;t responsible for
          what happens at a dinner.
        </p>
      </LegalSection>

      <LegalSection title="Changes and closing accounts">
        <p>
          We may change, pause or shut down dinnerclub. If we plan to close it for good, we will try to
          give you notice. You can stop using it at any time and ask us to delete your account. We may
          suspend accounts that break these terms.
        </p>
      </LegalSection>

      <LegalSection title="No guarantees">
        <p>
          dinnerclub is free and provided &ldquo;as is&rdquo;. We can&apos;t promise it will always work, be
          free of mistakes or send every reminder on time. As far as the law allows, we are not
          responsible for losses that come from using it, such as a missed reservation or a cancellation
          fee. Nothing here limits rights the law doesn&apos;t let you give up.
        </p>
      </LegalSection>

      <LegalSection title="Updates and questions">
        <p>
          If these terms change, we will update the date at the top, and we will email you about
          important changes. Questions? Write to <ContactLink />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
