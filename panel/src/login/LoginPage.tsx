import { useState } from "react";
import type { User } from "../api/types";
import type { Mood } from "../lib/mood";
import { Penny } from "../penny/Penny";
import { CodeStep } from "./CodeStep";
import { PhoneStep } from "./PhoneStep";
import "./login.css";

interface Props {
  notice: string | null;
  onLogin: (user: User) => void;
}

interface CodeRequest {
  phoneNumber: string;
  sent: boolean;
}

export function LoginPage({ notice, onLogin }: Props) {
  const [phoneInput, setPhoneInput] = useState("");
  const [mood, setMood] = useState<Mood>("happy");
  const [codeRequest, setCodeRequest] = useState<CodeRequest | null>(null);

  return (
    <main className="centered">
      <div className="login">
        <Penny mood={mood} size={232} entrance />
        <div className="login-block">
          {codeRequest ? (
            <CodeStep
              onMood={setMood}
              phoneNumber={codeRequest.phoneNumber}
              justSent={codeRequest.sent}
              onLogin={onLogin}
              onChangePhone={() => setCodeRequest(null)}
            />
          ) : (
            <PhoneStep
              onMood={setMood}
              notice={notice}
              input={phoneInput}
              onInput={setPhoneInput}
              onCodeSent={(phoneNumber) => setCodeRequest({ phoneNumber, sent: true })}
              onHasCode={(phoneNumber) => setCodeRequest({ phoneNumber, sent: false })}
            />
          )}
        </div>
      </div>
    </main>
  );
}
