import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import HeroSection from "./HeroSection";
import { getPlayerRewards } from "../services/rewards.js";
import './Homepage.css';
import NavButton from "./NavButton";
import { useAuth } from "../Auth-Page/AuthContext.jsx";
import { ensureUserProfile } from "../lib/userProfile.js";
import { supabase } from "../lib/supabaseClient.js";

function Homepage() {
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();

  const [rewards, setRewards] = useState(null);
  const [rewardsError, setRewardsError] = useState("");
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState("");

  useEffect(() => {
    if (!session) {
      setUsername("");
      setUsernameError("");
      return;
    }

    let active = true;

    async function loadUsername() {
      try {
        await ensureUserProfile(session);

        const { data, error } = await supabase
          .from("users")
          .select("username")
          .eq("auth_user_id", session.user.id)
          .single();

        if (error) throw error;
        if (active) setUsername(data.username);
      } catch (error) {
        if (active) setUsernameError(error.message);
      }
    }

    loadUsername();

    return () => {
      active = false;
    };
  }, [session?.user?.id]);

  useEffect(() => {
    if(!session) {
      setRewards(null);
      setRewardsError("");
      return;
    }

    let active = true;

    async function loadRewards() {
      try {
        const data = await getPlayerRewards();

        if (active) {
          setRewards(data);
        }
      } catch (error) {
        if (active) {
          setRewardsError(error.message);
        }
      }
    }

    loadRewards();

    return () => {
      active = false;
    };
  }, [session]);

  return (
    <div className="homepage-container">
      <header className="homepage-header">
        <h1>Study Quest</h1>
        <h2>
          {session && username
            ? `Welcome to StudyQuest, ${username}!`
            : "Welcome to StudyQuest!"}
        </h2>

        {usernameError && (
          <p role="alert">Unable to load your username: {usernameError}</p>
        )}

        <div className="button-container">
          {!authLoading && !session ? (
          <button className="signUp-button" onClick={() => navigate("/login")}>Create Account</button>
          ): null}
          <button className="createSet-button" onClick={() => navigate("/create")}>Begin a Study Set</button>
          <button className="team-button" onClick={() => navigate("/about")}>Meet the Team</button>
        </div>

        {rewards && (
          <div className="player-rewards px-round px-round--drop">
            <p>Level: {rewards.level}</p>
            <p>Total XP: {rewards.xp}</p>
            <p>Coins: {rewards.currency}</p>
          </div>
        )}

        {rewardsError && (
          <p role="alert">Unable to load rewards: {rewardsError}</p>
        )}


      </header>


      <HeroSection />
    </div>
  );
}

export default Homepage;
