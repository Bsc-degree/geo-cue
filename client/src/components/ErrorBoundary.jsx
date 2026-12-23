import { Component } from "react";
import { ErrorBox } from "./ui";

// בלי זה, שגיאה בדף אחד מוחקת את כל האתר מהמסך, וגם "חזור" לא מחזיר אותו.
// כאן השגיאה נשארת בתוך אזור התוכן, ומתאפסת כשעוברים לכתובת אחרת (resetKey).
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps, prevState) {
    // prevState.error: מאפסים רק שגיאה מהדף הקודם, לא כזו שקרתה בדף החדש
    if (prevState.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      return <ErrorBox>משהו השתבש בטעינת הדף. אפשר לחזור אחורה או לעבור לדף אחר.</ErrorBox>;
    }
    return this.props.children;
  }
}
