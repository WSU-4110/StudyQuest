import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DungeonScene from "./dungeon/DungeonScene.jsx";
import BountyBoard from "./bounty-board/BountyBoard.jsx";
import TeamHall, { TEAM_HALL_ID } from "./team-hall/TeamHall.jsx";
import { getPlayerRewards } from "../services/rewards.js";
import './Homepage.css';
import { useAuth } from "../Auth-Page/AuthContext.jsx";
import { ensureUserProfile } from "../lib/userProfile.js";
import { supabase } from "../lib/supabaseClient.js";

function scrollToTeamHall() {
  const hall = document.getElementById(TEAM_HALL_ID);
  if (!hall) return;
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  hall.scrollIntoView?.({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  hall.focus({ preventScroll: true });
}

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
        <DungeonScene />
        <h1>Study Quest</h1>
        <h2>
          {session && username
            ? `Welcome, ${username}!`
            : "Welcome to StudyQuest!"}
        </h2>

        {usernameError && (
          <p role="alert">Unable to load your username: {usernameError}</p>
        )}

        <div className="button-container">
          {!authLoading && !session ? (
          <button className="pixel-btn pixel-btn--gold home-cta" onClick={() => navigate("/login")}>Create Account</button>
          ): null}
          {session ? (
          <button className="pixel-btn home-cta" onClick={() => navigate("/create")}>Begin a Study Set</button>
          ) : null}
          <button className="pixel-btn pixel-btn--ghost home-cta" onClick={scrollToTeamHall}>Meet the Team</button>
        </div>

        {rewards && (
          <dl className="player-rewards pixel-panel">
            <div className="player-reward">
              <dt>Level</dt>
              <dd>{rewards.level}</dd>
            </div>
            <div className="player-reward">
              <dt>Total XP</dt>
              <dd>{rewards.xp}</dd>
            </div>
            <div className="player-reward">
              <dt>Coins</dt>
              <dd>{rewards.currency}</dd>
            </div>
          </dl>
        )}

        {rewardsError && (
          <p role="alert">Unable to load rewards: {rewardsError}</p>
        )}


      </header>

      <div className="home-divide" aria-hidden="true" />
      <BountyBoard />
      <div className="home-divide" aria-hidden="true" />
      <TeamHall />
    </div>
  );
}

export default Homepage;
