import type { Metadata } from "next";
import { ContactLink, LegalList, LegalPage, LegalSection } from "@/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy — dinnerclub",
  description: "What dinnerclub collects, who can see it, and how to have it deleted.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="dinnerclub is a free hobby project that helps friends plan dinners. It has no ads and no analytics trackers, and your information is never sold. This page explains what is stored, who can see it, and how to have it deleted."
    >
      <LegalSection title="What we collect">
        <LegalList
          items={[
            <><strong>Your account:</strong> your email address, and your name once you add it. If you sign up with a password, it is stored in scrambled (hashed) form.</>,
            <><strong>Your profile:</strong> anything you choose to add, such as a photo or emoji, your city, your Beli username, dietary needs and email settings.</>,
            <><strong>What you do in the app:</strong> clubs you create or join, dates you can make, restaurants you suggest or save, votes, RSVPs and plus-ones, reservation details, comments, ratings and open seats.</>,
            <><strong>Invitations:</strong> if you invite someone by email, we store their address so the invitation can reach them.</>,
            <><strong>Technical records:</strong> the companies that run our servers keep short-term logs, which can include IP addresses and browser details.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="If you sign in with Google">
        <p>
          Google shares your name, email address and profile photo with us. We use them only to create
          your account, sign you in and fill in your profile. We never see your Google password, and we
          do not ask for access to your Gmail, contacts, calendar or files.
        </p>
        <p>
          We do not sell this information, use it for advertising, or share it beyond what this page describes.
        </p>
      </LegalSection>

      <LegalSection title="How we use it">
        <p>
          To run the app: signing you in, showing your clubs and dinners, finding restaurants near your
          club&apos;s city, and sending emails about dinners you are part of. We also use it to fix problems
          and prevent misuse.
        </p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <LegalList
          items={[
            <><strong>People you share a club or dinner with</strong> can see your name, email address, photo, city and Beli username. Your profile also shows them your clubs, your top-rated restaurants and a summary of your tastes.</>,
            <><strong>People in the same club or dinner</strong> can see what you add there, including votes, RSVPs, comments and ratings.</>,
            <><strong>Dietary needs</strong> are visible to those same people unless you choose &ldquo;Only visible to you&rdquo; in your profile. They are visible by default once you add them.</>,
            <><strong>Anyone with an invite link</strong> can see a preview without signing in. A club link shows the club&apos;s name, city, member count and some members&apos; initials. A dinner link shows the dinner&apos;s details and the organizer&apos;s name.</>,
            <><strong>Uploaded profile photos</strong> can be opened by anyone who has the photo&apos;s web address.</>,
            <><strong>The person who runs dinnerclub</strong> can access stored information when needed to run the app, fix a problem or answer a request.</>,
          ]}
        />
      </LegalSection>

      <LegalSection title="Companies that help run dinnerclub">
        <LegalList
          items={[
            <><strong>Supabase</strong> stores the database and photos and handles sign-in.</>,
            <><strong>Vercel</strong> hosts the website.</>,
            <><strong>Resend</strong> delivers our emails, so it receives your email address and the message.</>,
            <><strong>Google</strong> provides Google sign-in, restaurant search and the site&apos;s fonts. Restaurant searches are sent from our server with the search words and city, not your name or email. Your browser loads fonts directly from Google, which shows Google your IP address.</>,
          ]}
        />
        <p>
          Our database is in the United States, and these companies may process information in other
          countries. We may also share information if the law requires it.
        </p>
        <p>
          Links to other services, such as Resy, OpenTable, Google Maps, WhatsApp or Beli, take you to
          sites with their own privacy policies.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use cookies only to keep you signed in and return you to the right page after sign-in. Your
          browser also remembers if you dismissed the &ldquo;install app&rdquo; banner. There are no
          advertising or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="Emails">
        <p>
          We email you about things like new polls, confirmed reservations and reminders. You can turn
          these off in your profile or with the unsubscribe link in the email. Some messages are always
          sent, such as password resets, club invitations and notices that someone joined your club.
        </p>
      </LegalSection>

      <LegalSection title="Keeping and deleting your information">
        <p>
          We keep your information while you have an account. You can edit your profile and delete your
          comments at any time. Leaving a club removes your membership, but what you added there stays.
        </p>
        <p>
          To get a copy of your information or have your account deleted, email <ContactLink /> from the
          address on your account. We will do it within 30 days. Dinners and clubs you shared with other
          people may stay, without your name or email attached.
        </p>
        <p>
          If someone invited you and you never joined, you can ask us to delete your email address the same way.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Connections to the site are encrypted, and access rules limit who can read each club and
          dinner. No service is perfectly secure, so please don&apos;t put sensitive information in comments or notes.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>
          dinnerclub is not for children under 13. If you think a child has created an account, tell us
          and we will delete it.
        </p>
      </LegalSection>

      <LegalSection title="Changes and questions">
        <p>
          If this policy changes, we will update the date at the top, and we will email you about
          important changes. Questions? Write to <ContactLink />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
