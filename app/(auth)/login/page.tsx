import LoginForm from "../../../components/auth/LoginForm.client";

export default function LoginPage() {
  const githubEnabled = Boolean(
    process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET
  );
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
  );

  return (
    <LoginForm githubEnabled={githubEnabled} googleEnabled={googleEnabled} />
  );
}
