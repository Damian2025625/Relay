import { Lead, H2, H3, P, Ul, Li, Strong } from "@/components/legal/ui";

export const metadata = {
  title: "Terms of Service | Relay",
  description:
    "The rules for using Relay: your account, your content, what you may and may not do, and how either side can end the agreement.",
};

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-[860px]">
    <article>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">
        Terms of Service
      </h1>
      <p className="mt-2 text-[13px] text-muted">Effective December 14, 2026</p>

      <div className="mt-6">
        <Lead>
          These terms govern your use of Relay. By creating an account or using the
          app, you agree to them. If you do not agree, do not use Relay.
        </Lead>
      </div>

      <H2>Your account</H2>
      <Ul>
        <Li>
          You need an account to use Relay. Provide an email you actually control —
          it is how we reach you for verification, password resets, and invites.
        </Li>
        <Li>
          Your email must be verified before you can use the app.
        </Li>
        <Li>
          You are responsible for keeping your password safe and for everything that
          happens under your account. Tell us right away if you think it has been
          compromised.
        </Li>
        <Li>
          You must be at least 13 years old to use Relay.
        </Li>
        <Li>
          One person may not share a single account. If a teammate needs access, invite
          them — it is free to do so.
        </Li>
      </Ul>

      <H2>Your workspaces and your content</H2>
      <P>
        Everything you and your team create in Relay — projects, tasks, comments,
        notes, forms, chat messages, and uploaded files — belongs to you and your
        workspace. Relay stores it and shows it back to you. We do not claim ownership
        of your content.
      </P>
      <P>
        You grant Relay the permission needed to operate: to store, transmit, and
        display your content so the product works as intended. That includes making
        your content visible to other members of the workspaces you choose to join.
      </P>
      <P>
        You are responsible for the content you put into Relay, including what you
        publish through a public form. Do not put content in Relay that you do not
        have the right to store.
      </P>

      <H2>Acceptable use</H2>
      <P>Do not use Relay to:</P>
      <Ul>
        <Li>Break the law, or help someone else do so.</Li>
        <Li>
          Post content that is harassing, hateful, threatening, or that violates the
          rights of others.
        </Li>
        <Li>
          Upload malware, or attempt to probe, scan, or breach the security of the
          service or any other system.
        </Li>
        <Li>
          Interfere with or disrupt the service — including overloading, abusing, or
          automating the app in a way that harms it for everyone else.
        </Li>
        <Li>
          Impersonate another person, or misrepresent your affiliation with a person
          or organisation.
        </Li>
        <Li>
          Resell, sublicense, or commercially exploit access to Relay without our
          written permission.
        </Li>
        <Li>
          Access data that does not belong to you, or try to get around the role
          permissions that control it.
        </Li>
      </Ul>
      <P>
        We may suspend or close an account that breaks these rules. Where we can, we
        will tell you first.
      </P>

      <H2>Workspaces are shared</H2>
      <P>
        When you join a workspace, other members of that workspace can see the work
        you put in it — your tasks, comments, and files. Your role (Owner, Admin,
        Editor, or Viewer) decides what you can change.
      </P>
      <P>
        If you are an Owner, remember that other people rely on the workspace.
        Transferring ownership or deleting content affects them too.
      </P>

      <H2>Public forms and links you share</H2>
      <P>
        Forms you publish can be opened by anyone with the link, and anyone can submit
        to them without an account. You are responsible for what your form asks for and
        what you do with the answers. If you do not want a form to be public, do not
        share its link.
      </P>

      <H2>Integrations</H2>
      <P>
        Relay can connect to GitHub, Linear, and Google Calendar. Connecting them is
        optional. When you connect one, you are also agreeing to that
        provider&apos;s terms, and you are authorising Relay to access the parts of
        your account that integration needs in order to work.
      </P>
      <P>
        You can disconnect an integration at any time from Settings → Integrations.
      </P>

      <H2>AI features</H2>
      <P>
        Relay includes AI features such as the assistant, task breakdown, and project
        generation. When you use them, relevant content from your workspace is sent to
        the configured AI provider to produce a response.
      </P>
      <P>
        <Strong>AI output is a suggestion, not a fact.</Strong> It can be wrong,
        incomplete, or out of date. You are responsible for reviewing it before acting
        on it. Do not rely on AI output as the sole basis for decisions that matter.
      </P>

      <H2>Our service</H2>
      <P>
        We work to keep Relay available and reliable, but it is provided{" "}
        <Strong>&quot;as is&quot;</Strong> and{" "}
        <Strong>&quot;as available&quot;</Strong>. We do not guarantee that it will be
        uninterrupted, error-free, or free of harmful components, or that it will meet
        any particular requirement.
      </P>
      <P>
        We may change, add, or remove features over time. We may also suspend or
        discontinue the service. If we do, we will try to give reasonable notice where
        we can.
      </P>

      <H2>Your content and ours</H2>
      <P>
        As stated above, your content stays yours. Relay&apos;s own design, code,
        branding, and logos belong to us and may not be copied or used without
        permission.
      </P>

      <H2>Ending your use</H2>
      <P>
        You can stop using Relay at any time, and delete your account from Settings →
        Account. Deleting your account is permanent and requires your password to
        confirm.
      </P>
      <P>
        We may suspend or terminate an account that violates these terms, creates a
        risk for other users, or is required to be closed by law.
      </P>
      <P>
        Some provisions survive the end of your account — in particular anything about
        ownership of content, limits of liability, and how disputes are handled.
      </P>

      <H2>Limitation of liability</H2>
      <P>
        To the fullest extent the law allows, Relay and the people who build and run it
        will not be liable for any indirect, incidental, special, consequential, or
        punitive damages, or for any loss of data, profits, goodwill, or business
        opportunity, arising from your use of — or inability to use — the service.
      </P>
      <P>
        Our total liability for any claim related to Relay will not exceed the amount
        you have paid us for the service in the twelve months before the claim arose.
        Since Relay is currently provided free of charge, that amount is zero.
      </P>
      <P>
        Some jurisdictions do not allow certain limitations, so some of the above may
        not apply to you.
      </P>

      <H2>Changes to these terms</H2>
      <P>
        We may update these terms. If a change is significant, we will update this page
        and revise the effective date above. Using Relay after a change means you
        accept the new terms. If you do not accept them, stop using Relay.
      </P>

      <H2>Contact</H2>
      <P>
        Questions about these terms:{" "}
        <a
          href="mailto:kanzegwu@gmail.com"
          className="font-medium text-brand hover:underline"
        >
          kanzegwu@gmail.com
        </a>
        .
      </P>
    </article>
    </div>
  );
}
