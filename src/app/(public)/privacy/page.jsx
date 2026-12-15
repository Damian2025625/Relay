import { Lead, H2, H3, P, Ul, Li, Strong } from "@/components/legal/ui";

export const metadata = {
  title: "Privacy Policy | Relay",
  description:
    "What Relay collects, why it is collected, who it is shared with, and how to export or delete it.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-[860px]">
    <article>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Privacy Policy</h1>
      <p className="mt-2 text-[13px] text-muted">Effective December 14, 2026</p>

      <div className="mt-6">
        <Lead>
          This policy explains what Relay collects when you use the app, why, and what
          control you have over it. The short version: Relay stores the workspace content
          you create, uses a small set of providers to run, and does not sell your data
          or run advertising trackers.
        </Lead>
      </div>

      <H2>Information we collect</H2>

      <H3>Account information</H3>
      <P>
        Your name, email address, a password (stored only as a hash, never in plain
        text), an optional profile picture, and whether your email has been verified.
      </P>

      <H3>Workspace content</H3>
      <P>
        Everything you and your teammates create inside Relay: projects, boards, columns,
        tasks, subtasks, labels, comments, reactions, notes, forms and their submissions,
        chat channels and messages, saved views, time entries, sprints, and notification
        settings. This is the content Relay exists to store.
      </P>

      <H3>Files you upload</H3>
      <P>
        Attachments on tasks, files shared in chat, files submitted through public
        forms, and your avatar. Files are stored in{" "}
        <Strong>Backblaze B2</Strong>, an S3-compatible object storage provider. In a
        local development setup they are written to disk on the machine running the app
        instead.
      </P>

      <H3>Session and device information</H3>
      <P>
        When you sign in we record the browser, operating system, device type, IP
        address, and last active time of that session. This powers the{" "}
        <Strong>Active sessions</Strong> list in Settings → Account, so you can see and
        revoke access from other devices. Sessions expire after 7 days.
      </P>

      <H3>Information from sign-in providers</H3>
      <P>
        If you choose to sign in with GitHub or Google, we receive your email address
        and name from that provider. We do not receive your password from them.
      </P>

      <H3>Connected integrations</H3>
      <P>
        If you connect GitHub, Linear, or Google Calendar, we store the credentials
        needed to keep that connection working — including refresh tokens for Linear and
        Google Calendar — so sync can run without asking you to re-authorise each time.
      </P>

      <H2>How we use your information</H2>
      <Ul>
        <Li>
          <Strong>To run the product.</Strong> Authenticating you, showing your boards
          and tasks, saving edits, and syncing changes to teammates in real time.
        </Li>
        <Li>
          <Strong>To send transactional email.</Strong> Email verification, password
          resets, workspace invites, and the notification digests you have turned on.
          Relay does not send marketing email.
        </Li>
        <Li>
          <Strong>To keep your account secure.</Strong> Password reset, session
          management, and detecting sign-in from an unfamiliar device.
        </Li>
        <Li>
          <Strong>To answer you when you ask the AI assistant.</Strong> When you use an
          AI feature, the relevant board, task, and workspace context is sent to the AI
          provider to generate the reply. See below.
        </Li>
      </Ul>

      <H2>Cookies and local storage</H2>
      <P>
        Relay sets one cookie: <Strong>session</Strong>. It holds the token that keeps
        you signed in. It is <Strong>httpOnly</Strong> (JavaScript cannot read it),{" "}
        <Strong>SameSite=Lax</Strong>, marked secure in production, and expires after 7
        days. Sign-in flows with GitHub, Google, and Linear also set a short-lived state
        cookie that exists only long enough to complete the redirect and is cleared
        immediately after.
      </P>
      <P>
        Relay stores two small items in your browser&apos;s local storage: your theme
        choice (dark or light) and the last board you had open, so it can be restored on
        your next visit.
      </P>
      <P>
        <Strong>Relay has no analytics, advertising, or cross-site tracking cookies.</Strong>{" "}
        Nothing on this site follows you to other websites.
      </P>

      <H2>AI features</H2>
      <P>
        When you use the assistant, task breakdown, or project generator, the context
        needed for that request — including task titles, descriptions, due dates, and
        board structure — is sent to the AI provider configured for this deployment
        (OpenRouter, or Google Gemini as a fallback). That content is used to generate
        your response and is handled under the AI provider&apos;s own terms.
      </P>
      <P>
        AI output can be wrong. Review it before relying on it for anything important.
      </P>

      <H2>Who we share information with</H2>
      <P>Relay uses a small set of providers to operate. Each only receives what it needs:</P>
      <Ul>
        <Li>
          <Strong>Database host</Strong> — stores all workspace and account data.
        </Li>
        <Li>
          <Strong>Backblaze B2</Strong> — stores uploaded files.
        </Li>
        <Li>
          <Strong>Pusher</Strong> — delivers real-time updates between browsers.
        </Li>
        <Li>
          <Strong>Email provider</Strong> — sends verification, reset, invite, and
          digest email.
        </Li>
        <Li>
          <Strong>OpenRouter / Google Gemini</Strong> — generates AI responses when you
          use an AI feature.
        </Li>
        <Li>
          <Strong>GitHub, Google, Linear</Strong> — only if you sign in with them or
          connect the integration.
        </Li>
      </Ul>
      <P>
        We do not sell your information. We do not share it with advertisers. We may
        disclose it if required by law, or if needed to protect the rights, safety, or
        property of Relay, its users, or the public.
      </P>

      <H2>Public forms and shareable links</H2>
      <P>
        A form you publish is reachable by anyone with its link, and anyone can submit
        to it without an account. What you put in a public form is visible to whoever
        receives the submission. Don&apos;t publish a form you are not willing to share
        publicly.
      </P>

      <H2>How long we keep it</H2>
      <P>
        Workspace content is kept for as long as your account and workspace exist.
        Sessions expire after 7 days. When you delete your account, your user record
        and everything tied to it are deleted — see below for what that does to shared
        workspaces.
      </P>

      <H2>Your choices and rights</H2>
      <Ul>
        <Li>
          <Strong>Export your data.</Strong> Settings → Account → export downloads a
          copy of your profile, workspaces, boards, tasks, and notes as JSON.
        </Li>
        <Li>
          <Strong>Delete your account.</Strong> Settings → Account → delete removes your
          account and its content permanently. It requires your password to confirm.
        </Li>
        <Li>
          <Strong>Review and revoke sessions.</Strong> Settings → Account → active
          sessions shows every device signed in as you, with the option to sign them
          out.
        </Li>
        <Li>
          <Strong>Control notifications.</Strong> Settings → Notifications chooses which
          events reach you by email or in the app.
        </Li>
        <Li>
          <Strong>Correct your details.</Strong> Settings → Account lets you change your
          name, email, password, and avatar.
        </Li>
      </Ul>

      <H2>Deleting an account that others rely on</H2>
      <P>
        Workspaces are shared. Deleting your account removes your personal content, but
        workspaces you belong to and tasks created by others remain for the rest of the
        workspace. Owner-only content disappears with the account, so transfer ownership
        first if the workspace needs to survive.
      </P>

      <H2 id="security">Security</H2>
      <P>
        Passwords are stored hashed. Session cookies are httpOnly and can&apos;t be read
        by page JavaScript. Communication with the app runs over HTTPS in production.
        Access to workspaces is checked per request against your role.
      </P>
      <P>
        No system is perfectly secure. If you believe you have found a
        vulnerability, email us and we will look into it.
      </P>

      <H2>Children</H2>
      <P>
        Relay is a work tool and is not directed at children under 13. We do not
        knowingly collect information from them.
      </P>

      <H2>Changes to this policy</H2>
      <P>
        If this policy changes in a meaningful way, we will update this page and revise
        the effective date above. Continued use of Relay after a change means you
        accept the revised policy.
      </P>

      <H2>Contact</H2>
      <P>
        Questions about this policy, your data, or a deletion request:{" "}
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
