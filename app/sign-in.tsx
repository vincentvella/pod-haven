import { useState } from "react";
import { ScrollView, TextInput, View, type TextInputProps } from "react-native";
import { router } from "expo-router";
import { ClerkProvider, isClerkAPIResponseError, useClerk, useSignIn, useSignUp } from "@clerk/expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/Text";
import { useColors } from "@/services/theme/useColors";
import { clerkKey, signInWith } from "@/sync/account";
import { openPrivacyPolicy } from "@/utils/links";

const UNREACHABLE = "Couldn't reach the sign-in service. Check your connection, then try again";
const codeOf = (error: unknown) => (isClerkAPIResponseError(error) ? error.errors[0]?.code : undefined);

function explain(error: unknown): string {
  switch (codeOf(error)) {
    case "form_code_incorrect":
      return "That code isn't right. Check the email and try again";
    case "verification_expired":
      return "That code has expired. Send a new one";
    case "verification_failed":
      return "Too many wrong codes. Send a new one";
    case "form_param_format_invalid":
    case "form_param_nil":
    case "form_identifier_invalid":
      return "Enter a full email address, like name@example.com";
    case "too_many_requests":
    case "user_locked":
      return "Too many tries. Wait a while, then try again";
    case undefined:
      return UNREACHABLE;
    default:
      console.warn("[sign-in]", codeOf(error));
      return "Something went wrong. Try again";
  }
}

function Field({ label, ...input }: { label: string } & TextInputProps) {
  const colors = useColors();
  return (
    <View className="gap-2">
      <Text type="title">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.faint}
        className="bg-raised rounded-xl px-4 py-3 min-h-[48px] text-ink text-base leading-5"
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
      />
    </View>
  );
}

type Start = { round: number; email: string; problem: string };

function Form({ start, restart }: { start: Start; restart: (email: string) => void }) {
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const [email, setEmail] = useState(start.email);
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState<"next" | "resend" | null>(null);
  const [problem, setProblem] = useState(start.problem);

  const attempt = async (what: "next" | "resend", work: () => Promise<void>) => {
    if (busy) return;
    setBusy(what);
    setProblem("");
    for (let i = 0; i < 40 && !clerk.loaded; i++) await new Promise((r) => setTimeout(r, 250));
    if (!clerk.loaded) return restart(email); // Clerk starts only once, and until it has, every call waits for good
    try {
      await work();
    } catch (e) {
      setProblem(explain(e));
    } finally {
      setBusy(null);
    }
  };
  const check = ({ error }: { error: unknown }) => {
    if (error) throw error;
  };

  const sendCode = async () => {
    if (clerk.session) await clerk.signOut(); // left from a try that stopped halfway
    // Clerk only says whether there is an account after the code, so nobody can test whose address has one
    check(await signIn.create({ identifier: email.trim(), signUpIfMissing: true }));
    check(await signIn.emailCode.sendCode());
    setCode("");
    setStep("code");
  };

  const finish = async (typed: string) => {
    if (!clerk.session) {
      const { error } = await signIn.emailCode.verifyCode({ code: typed.trim() });
      if (error && codeOf(error) !== "sign_up_if_missing_transfer") {
        if (codeOf(error)) setCode(""); // ready for the next try, unless it was only the connection
        throw error;
      }
      if (error) check(await signUp.create({ transfer: true }));
      check(await (error ? signUp : signIn).finalize());
    }
    const token = await clerk.session?.getToken();
    if (!token) throw new Error("No session after signing in");
    await signInWith(token);
    clerk.signOut().catch(() => {}); // the device has its own login now
    router.back();
  };

  return step === "email" ? (
    <>
      <Text>
        We'll email you a code, so there's no password to remember. If you're new, this makes your account.
      </Text>
      <Field
        key="email"
        label="Email address"
        placeholder="name@example.com"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType="next"
        onSubmitEditing={() => attempt("next", sendCode)}
      />
      <Problem text={problem} />
      <Button label="Email me a code" kind="primary" busy={busy === "next"} onPress={() => attempt("next", sendCode)} />
      <Button label="How your data is used" onPress={openPrivacyPolicy} />
    </>
  ) : (
    <>
      <Text>We sent a code to {email.trim()}. It can take a minute, and may land in your spam folder.</Text>
      <Field
        key="code"
        label="6-digit code"
        value={code}
        maxLength={6}
        onChangeText={(typed) => {
          setCode(typed);
          if (typed.length === 6) attempt("next", () => finish(typed));
        }}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
      />
      <Problem text={problem} />
      <Button label="Sign in" kind="primary" busy={busy === "next"} onPress={() => attempt("next", () => finish(code))} />
      <Button label="Send a new code" busy={busy === "resend"} onPress={() => attempt("resend", sendCode)} />
      <Button label="Use a different email" onPress={() => { setProblem(""); setStep("email"); }} />
    </>
  );
}

function Problem({ text }: { text: string }) {
  return text ? <Text accessibilityRole="alert" className="text-danger">{text}</Text> : null;
}

export default function SignIn() {
  const insets = useSafeAreaInsets();
  const [start, setStart] = useState<Start>({ round: 0, email: "", problem: "" });
  if (!clerkKey) return null;
  return (
    <ScrollView
      className="flex-1 bg-page"
      contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 20, gap: 16, width: "100%", maxWidth: 560, alignSelf: "center" }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View className="flex-row items-center justify-between">
        <Text type="heading">Sign in</Text>
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
      </View>
      {/* Kept in memory only: Clerk confirms who this is once, then the device has its own login */}
      <ClerkProvider key={start.round} publishableKey={clerkKey}>
        <Form start={start} restart={(email) => setStart({ round: start.round + 1, email, problem: UNREACHABLE })} />
      </ClerkProvider>
    </ScrollView>
  );
}
