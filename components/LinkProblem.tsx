import MessagePage from "./MessagePage";
import { mainButton, textLink } from "./styles";

type LinkTo = { href: string; label: string };
type Props = { title: string; message: string; action?: LinkTo; secondary?: LinkTo };

/** Full page shown when a shared link can't take someone where they wanted to go. */
export default function LinkProblem({ title, message, action = { href: "/", label: "Go to dinnerclub" }, secondary }: Props) {
  return (
    <MessagePage title={title} message={message}>
      <a href={action.href} className={mainButton}>{action.label}</a>
      {secondary && <a href={secondary.href} className={textLink}>{secondary.label}</a>}
    </MessagePage>
  );
}
