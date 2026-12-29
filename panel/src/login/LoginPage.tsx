import { useState } from "react";
import type { User } from "../api/types";
import { Brand } from "../components/Brand";
import { CodeStep } from "./CodeStep";
import { PhoneStep } from "./PhoneStep";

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
  const [codeRequest, setCodeRequest] = useState<CodeRequest | null>(null);

  return (
    <main className="centered">
      <div className="login">
        <Brand />
        {codeRequest ? (
          <CodeStep
            phoneNumber={codeRequest.phoneNumber}
            justSent={codeRequest.sent}
            onLogin={onLogin}
            onChangePhone={() => setCodeRequest(null)}
          />
        ) : (
          <PhoneStep
            notice={notice}
            input={phoneInput}
            onInput={setPhoneInput}
            onCodeSent={(phoneNumber) => setCodeRequest({ phoneNumber, sent: true })}
            onHasCode={(phoneNumber) => setCodeRequest({ phoneNumber, sent: false })}
          />
        )}
      </div>
    </main>
  );
}
