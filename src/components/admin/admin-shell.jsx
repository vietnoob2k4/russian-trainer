"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { TopbarScene } from "@/components/layout/topbar-scene";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { HeaderCalendar } from "@/components/layout/header-calendar";
import { MailMenu } from "@/components/layout/mail-menu";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { UserAvatarBadge, UserMenu } from "@/components/layout/user-menu";
import { AccountSecurityDialog } from "@/components/layout/account-security-dialog";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { useRussoTheme } from "@/lib/client/theme";
import { SEASONS, SeasonArt } from "@/components/ui/season-art";
import {
  adminSections,
  canUseStudyRoutes,
  isStudyPathname,
  isTeacherUser,
  landingPathFor,
  roleName,
} from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import { MenuIcon } from "./menu-icons";
import { MenuSearch, searchMenu } from "./menu-search";
import { MenuEdge, useMenuSize } from "./menu-size";

const FALLBACK_MODULES = [
  {
    id: "mod-overview",
    code: "OVERVIEW",
    name: "Tổng quan & Thống kê",
    nameRu: "Статистика и обзор",
    icon: "chart",
    operations: [
      {
        id: "op-overview-view",
        code: "OVERVIEW_DASHBOARD",
        name: "Thống kê tổng quan",
        nameRu: "Сводка и графики",
        permissionCode: "OVERVIEW_VIEW",
        url: "/admin",
      },
    ],
  },
  {
    id: "mod-users-access",
    code: "USERS_ACCESS",
    name: "Người dùng & Phân quyền",
    nameRu: "Пользователи и доступ",
    icon: "users",
    operations: [
      {
        id: "op-users-list",
        code: "USER_LIST",
        name: "Người dùng",
        nameRu: "Пользователи",
        permissionCode: "USER_VIEW",
        url: "/admin/users",
      },
      {
        id: "op-roles-user-role",
        code: "USER_ROLE_MANAGE",
        name: "Vai trò & User-Role",
        nameRu: "Роли и права",
        permissionCode: "ROLE_VIEW",
        url: "/admin/roles",
      },
      {
        id: "op-modules-manage",
        code: "MODULE_MANAGE",
        name: "Quản lý Module",
        nameRu: "Модули меню",
        permissionCode: "ROLE_VIEW",
        url: "/admin/modules",
      },
      {
        id: "op-operations-manage",
        code: "OPERATION_MANAGE",
        name: "Quản lý Chức năng",
        nameRu: "Операции меню",
        permissionCode: "ROLE_VIEW",
        url: "/admin/operations",
      },
      {
        id: "op-users-activity",
        code: "USER_ACTIVITY_LOG",
        name: "Nhật ký sử dụng",
        nameRu: "Журнал использования",
        permissionCode: "USER_ACTIVITY",
        url: "/admin/activity",
      },
    ],
  },
  {
    id: "mod-exercises",
    code: "EXERCISES",
    name: "Quản lý bài tập",
    nameRu: "Задания и тесты",
    icon: "exercises",
    operations: [
      {
        id: "op-exercises-list",
        code: "EXERCISE_EXAMS",
        name: "Bộ bài tập",
        nameRu: "Тесты и наборы",
        permissionCode: "EXAM_VIEW",
        url: "/admin/exercises",
      },
      {
        id: "op-questions-bank",
        code: "EXERCISE_QUESTIONS",
        name: "Ngân hàng câu hỏi",
        nameRu: "Банк вопросов",
        permissionCode: "QUESTION_VIEW",
        url: "/admin/exercises?tab=questions",
      },
    ],
  },
  {
    id: "mod-classes",
    code: "CLASSES",
    name: "Lớp học & Giao bài",
    nameRu: "Классы и задания",
    icon: "users",
    operations: [
      {
        id: "op-classes-list",
        code: "CLASS_LIST",
        name: "Quản lý lớp học",
        nameRu: "Мои классы",
        permissionCode: "CLASS_VIEW",
        url: "/admin/classes",
      },
      {
        id: "op-classes-assign",
        code: "CLASS_ASSIGNMENTS",
        name: "Giao bài tập",
        nameRu: "Выдать задание",
        permissionCode: "ASSIGNMENT_MANAGE",
        url: "/admin/classes?tab=assignments",
      },
    ],
  },
  {
    id: "mod-content",
    code: "CONTENT",
    name: "Nội dung & Góp ý",
    nameRu: "Контент и отзывы",
    icon: "blog",
    operations: [
      {
        id: "op-posts-moderate",
        code: "BLOG_POSTS_REVIEW",
        name: "Duyệt bài viết",
        nameRu: "Модерация статей",
        permissionCode: "BLOG_VIEW",
        url: "/admin/posts",
      },
      {
        id: "op-feedback-list",
        code: "FEEDBACK_LIST",
        name: "Góp ý bạn đọc",
        nameRu: "Отзывы читателей",
        permissionCode: "FEEDBACK_VIEW",
        url: "/admin/feedback",
      },
    ],
  },
  {
    id: "mod-teaching",
    code: "LEARNING",
    name: "Học tập & Luyện thi",
    nameRu: "Обучение и тесты",
    icon: "book",
    operations: [
      {
        id: "op-teaching-portal",
        code: "TEACHING_PORTAL",
        name: "Trang chính",
        nameRu: "Главная",
        permissionCode: "",
        url: "/portal",
      },
      {
        id: "op-learning-assignments",
        code: "LEARNING_ASSIGNMENTS",
        name: "Bài tập được giao",
        nameRu: "Назначенные задания",
        permissionCode: "",
        url: "/assignments",
      },
      {
        id: "op-teaching-practice",
        code: "TEACHER_PRACTICE",
        name: "Luyện tập & Tạo đề",
        nameRu: "Тренировка и тесты",
        permissionCode: "",
        url: "/practice",
      },
      {
        id: "op-teaching-library",
        code: "TEACHER_LIBRARY",
        name: "Kho đề đã lưu",
        nameRu: "Банк тестов",
        permissionCode: "",
        url: "/library",
      },
      {
        id: "op-teaching-history",
        code: "LEARNING_HISTORY",
        name: "Lịch sử làm bài",
        nameRu: "История попыток",
        permissionCode: "",
        url: "/history",
      },
      {
        id: "op-teaching-guide",
        code: "TEACHER_GUIDE",
        name: "Cách học hiệu quả",
        nameRu: "Методика",
        permissionCode: "",
        url: "/guide",
      },
    ],
  },
  {
    id: "mod-communication",
    code: "COMMUNICATION",
    name: "Trao đổi & Tin nhắn",
    nameRu: "Чат и сообщения",
    icon: "message",
    operations: [
      {
        id: "op-chat-messages",
        code: "CHAT_MESSAGES",
        name: "Tin nhắn trực tuyến",
        nameRu: "Сообщения",
        permissionCode: "CHAT_USE",
        url: "/messages",
      },
      {
        id: "op-user-feedback",
        code: "USER_FEEDBACK",
        name: "Góp ý & Phản ánh",
        nameRu: "Отзывы и обращения",
        permissionCode: "",
        url: "/feedback",
      },
    ],
  },
  {
    id: "mod-system",
    code: "SYSTEM_PROFILE",
    name: "Tài khoản cá nhân",
    nameRu: "Личный кабинет",
    icon: "sliders",
    operations: [
      {
        id: "op-profile-view",
        code: "ADMIN_PROFILE",
        name: "Thông tin cá nhân",
        nameRu: "Личный профиль",
        permissionCode: "",
        url: "/profile",
      },
    ],
  },
  {
    id: "mod-public",
    code: "PUBLIC",
    name: "Cổng công khai",
    nameRu: "Публичный блог",
    icon: "globe",
    operations: [
      {
        id: "op-blog-public",
        code: "PUBLIC_BLOG_LINK",
        name: "Blog tiếng Nga",
        nameRu: "Блог о русском",
        permissionCode: "",
        url: "/",
      },
    ],
  },
];

function isOperationActive(opUrl, pathname, queryString) {
  if (!opUrl) return false;
  const [targetPath, targetQuery] = opUrl.split("?");
  if (targetPath === "/") return pathname === "/";
  if (targetPath === "/admin") return pathname === "/admin" && !targetQuery;
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const expected = new URLSearchParams(targetQuery);
    const actual = new URLSearchParams(queryString);
    for (const [k, v] of expected.entries()) {
      if (actual.get(k) !== v) return false;
    }
    return true;
  }
  if (targetPath === "/practice") {
    return (
      pathname === "/practice" || pathname === "/exam" || pathname === "/result"
    );
  }
  if (targetPath === "/admin/exercises" || targetPath === "/admin/classes") {
    const actual = new URLSearchParams(queryString);
    return (
      pathname === targetPath &&
      actual.get("tab") !== "questions" &&
      actual.get("tab") !== "assignments"
    );
  }
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

function AdminDynamicMenu({
  modules,
  pendingCount,
  chatUnread,
  onNavigate,
  lang,
  theme,
  mini,
  searching,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const [collapsed, setCollapsed] = useState({});
  // Folded to icons, the menu opens one group at a time beside its icon.
  const [flyout, setFlyout] = useState(null);
  const nav = useRef(null);

  useEffect(() => setFlyout(null), [mini, pathname, queryString]);
  useEffect(() => {
    if (!flyout) return undefined;
    const onPress = (e) => {
      if (!nav.current?.contains(e.target)) setFlyout(null);
    };
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [flyout]);

  function openFlyout(group, mod) {
    const height = 58 + (mod.operations || []).length * 36;
    const top = Math.min(
      group.getBoundingClientRect().top,
      window.innerHeight - height - 8,
    );
    setFlyout({ code: mod.code, top: Math.max(8, top) });
  }

  function toggleModule(code) {
    setCollapsed((old) => ({ ...old, [code]: !old[code] }));
  }

  return (
    <nav
      ref={nav}
      className="admin-module-nav"
      aria-label={pick(lang, "Menu phân hệ quản trị", "Меню модулей")}
    >
      {modules.map((mod) => {
        const hasActiveChild = (mod.operations || []).some((op) =>
          isOperationActive(op.url, pathname, queryString),
        );
        const isOpen = mini
          ? flyout?.code === mod.code
          : searching
            ? true
            : collapsed[mod.code] !== undefined
              ? !collapsed[mod.code]
              : true;
        const name = lang === "ru" ? mod.nameRu || mod.name : mod.name;
        const waiting = (mod.operations || []).reduce(
          (sum, op) =>
            sum +
            (op.url === "/admin/posts" ? pendingCount : 0) +
            (op.url === "/messages" ? chatUnread : 0),
          0,
        );

        return (
          <div
            key={mod.id || mod.code}
            className={`admin-module-group${hasActiveChild ? " has-active" : ""}`}
            {...(mini && {
              onPointerEnter: (e) =>
                e.pointerType === "mouse" && openFlyout(e.currentTarget, mod),
              onPointerLeave: (e) =>
                e.pointerType === "mouse" && setFlyout(null),
              onKeyDown: (e) => {
                if (e.key !== "Escape") return;
                setFlyout(null);
                e.currentTarget.querySelector("button").focus();
              },
              onBlur: (e) => {
                if (
                  e.relatedTarget &&
                  !e.currentTarget.contains(e.relatedTarget)
                )
                  setFlyout(null);
              },
            })}
          >
            <button
              type="button"
              className="admin-module-trigger"
              aria-expanded={isOpen}
              aria-label={mini ? name : undefined}
              onClick={(e) =>
                mini ? openFlyout(e.currentTarget, mod) : toggleModule(mod.code)
              }
            >
              <span className="admin-module-icon" aria-hidden="true">
                <MenuIcon name={mod.icon} theme={theme} />
              </span>
              {mini && waiting > 0 && (
                <span className="admin-nav-badge admin-module-waiting">
                  {waiting > 99 ? "99+" : waiting}
                </span>
              )}
              <span className="admin-module-name">{name}</span>
              <span
                className={`admin-module-caret${isOpen ? " is-open" : ""}`}
                aria-hidden="true"
              >
                ▾
              </span>
            </button>

            {isOpen && (
              <div
                className="admin-module-ops"
                style={mini ? { top: flyout.top } : undefined}
              >
                {mini && <strong className="admin-flyout-title">{name}</strong>}
                {(mod.operations || []).map((op, idx) => {
                  const active = isOperationActive(
                    op.url,
                    pathname,
                    queryString,
                  );
                  const showBadge =
                    op.url === "/admin/posts" && pendingCount > 0;
                  const showChatBadge =
                    op.url === "/messages" && chatUnread > 0;
                  return (
                    <Link
                      key={op.id || op.code}
                      href={op.url}
                      aria-current={active ? "page" : undefined}
                      className={`admin-op-link${active ? " active" : ""}`}
                      onClick={(e) => {
                        if (op.url?.startsWith("/") && onNavigate) {
                          e.preventDefault();
                          onNavigate(op.url);
                        }
                      }}
                    >
                      <span className="admin-op-index">{idx + 1}.</span>
                      <span className="admin-op-label">
                        {lang === "ru" ? op.nameRu || op.name : op.name}
                      </span>
                      {showBadge && (
                        <span className="admin-nav-badge">{pendingCount}</span>
                      )}
                      {showChatBadge && (
                        <span className="admin-nav-badge">
                          {chatUnread > 99 ? "99+" : chatUnread}
                        </span>
                      )}
                      {op.url === "/" && (
                        <span className="admin-op-ext" aria-hidden="true">
                          ↗
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const chat = useChat();
  const theme = useRussoTheme();
  const season = SEASONS[theme];
  const menu = useMenuSize();
  const [menuQuery, setMenuQuery] = useState("");
  const {
    user,
    profile,
    api,
    can,
    logout,
    busy,
    securityOpen,
    setSecurityOpen,
    lang,
  } = trainer;
  const [pendingCount, setPendingCount] = useState(0);
  const [menuModules, setMenuModules] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const canStudyMenu = canUseStudyRoutes(user);

  const canModerate = can("BLOG_MODERATE");
  const visibleModules = (
    menuModules && menuModules.length > 0
      ? menuModules
      : FALLBACK_MODULES.filter(
          (m) =>
            (m.code !== "LEARNING" && m.code !== "TEACHING") || canStudyMenu,
        )
          .map((m) => ({
            ...m,
            operations: m.operations.filter(
              (op) =>
                (!op.permissionCode || can(op.permissionCode)) &&
                (!user?.isAdmin ||
                  !/^\/(portal|assignments|practice|library|history|guide|feedback)/.test(
                    op.url || "",
                  )) &&
                (!isTeacherUser(user) ||
                  !/^\/admin\/(users|roles|modules|operations|activity)/.test(
                    op.url || "",
                  )),
            ),
          }))
          .filter((m) => m.operations.length > 0)
  ).map((m) =>
    canModerate
      ? m
      : {
          ...m,
          operations: m.operations.map((op) =>
            op.code === "BLOG_POSTS_REVIEW"
              ? { ...op, name: "Bài viết của tôi", nameRu: "Мои статьи" }
              : op,
          ),
        },
  );

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const loadPending = useCallback(() => {
    // The badge is a review queue, so only for those who can review.
    if (!user?.permissions?.includes("BLOG_MODERATE")) {
      setPendingCount(0);
      return;
    }
    api("/api/admin/blog", { action: "list", status: "pending", limit: 1 })
      .then((data) => {
        if (typeof data?.statusCounts?.pending === "number") {
          setPendingCount(
            data.statusCounts.pending + (data.statusCounts.revisions || 0),
          );
        }
      })
      .catch(() => {});
  }, [api, user?.permissions]);

  const loadMenu = useCallback(() => {
    if (!user) {
      setMenuModules(null);
      return;
    }
    api("/api/menu", { action: "list" })
      .then((data) => {
        if (Array.isArray(data?.modules)) {
          setMenuModules(data.modules);
        }
      })
      .catch(() => {});
  }, [api, user]);

  useEffect(() => {
    loadPending();
    loadMenu();
  }, [loadPending, loadMenu, pathname]);

  useEffect(() => {
    const onPending = () => loadPending();
    const onMenu = () => loadMenu();
    window.addEventListener("russo-admin-pending-refresh", onPending);
    window.addEventListener("russo-admin-menu-refresh", onMenu);
    return () => {
      window.removeEventListener("russo-admin-pending-refresh", onPending);
      window.removeEventListener("russo-admin-menu-refresh", onMenu);
    };
  }, [loadMenu, loadPending]);

  // Folded, the menu has no box to show or clear what is being searched.
  const query = menu.mini ? "" : menuQuery.trim();
  const shownModules = searchMenu(visibleModules, query);
  function openPage(url) {
    setMenuQuery("");
    setDrawerOpen(false);
    trainer.navigate(url);
  }

  const pageTitle =
    pathname === "/admin"
      ? pick(lang, "Thống kê", "Статистика")
      : pathname.startsWith("/admin/users")
        ? pick(lang, "Người dùng", "Пользователи")
        : pathname.startsWith("/admin/activity")
          ? pick(lang, "Nhật ký sử dụng", "Журнал использования")
          : pathname.startsWith("/admin/roles")
            ? pick(lang, "Vai trò & User-Role", "Роли и права")
            : pathname.startsWith("/admin/modules")
              ? pick(lang, "Quản lý Module", "Модули меню")
              : pathname.startsWith("/admin/operations")
                ? pick(lang, "Quản lý Chức năng", "Операции меню")
                : pathname.startsWith("/admin/exercises")
                  ? pick(lang, "Quản lý bài tập", "Задания и тесты")
                  : pathname.startsWith("/admin/classes")
                    ? pick(lang, "Lớp học & Giao bài", "Классы и задания")
                    : pathname === "/admin/posts"
                      ? canModerate
                        ? pick(lang, "Duyệt bài viết", "Модерация статей")
                        : pick(lang, "Bài viết của tôi", "Мои статьи")
                      : pathname.startsWith("/admin/posts/")
                        ? pick(lang, "Bài viết", "Статья")
                        : pathname.startsWith("/admin/feedback")
                          ? pick(lang, "Góp ý bạn đọc", "Отзывы и предложения")
                          : pathname === "/profile"
                            ? pick(lang, "Thông tin cá nhân", "Личный профиль")
                            : pathname === "/notifications"
                              ? pick(lang, "Thông báo", "Уведомления")
                              : pathname === "/messages"
                                ? pick(lang, "Tin nhắn trực tuyến", "Сообщения")
                                : pathname === "/feedback"
                                  ? pick(
                                      lang,
                                      "Góp ý & Phản ánh",
                                      "Отзывы и обращения",
                                    )
                                  : pathname === "/portal"
                                    ? pick(lang, "Trang chính", "Главная")
                                    : pathname === "/assignments"
                                      ? pick(
                                          lang,
                                          "Bài tập được giao",
                                          "Назначенные задания",
                                        )
                                      : pathname === "/practice"
                                        ? pick(lang, "Luyện tập", "Тренировка")
                                        : pathname === "/library"
                                          ? pick(
                                              lang,
                                              "Kho đề đã lưu",
                                              "Банк тестов",
                                            )
                                          : pathname === "/history"
                                            ? pick(
                                                lang,
                                                "Lịch sử làm bài",
                                                "История",
                                              )
                                            : pathname.startsWith("/history/")
                                              ? pick(
                                                  lang,
                                                  "Xem lại bài",
                                                  "Разбор попытки",
                                                )
                                              : pathname === "/guide"
                                                ? pick(
                                                    lang,
                                                    "Cách học hiệu quả",
                                                    "Методика",
                                                  )
                                                : pathname === "/exam"
                                                  ? pick(
                                                      lang,
                                                      "Làm bài",
                                                      "Задание",
                                                    )
                                                  : pathname === "/result"
                                                    ? pick(
                                                        lang,
                                                        "Kết quả",
                                                        "Результаты",
                                                      )
                                                    : pick(
                                                        lang,
                                                        "Quản trị",
                                                        "Управление",
                                                      );

  const displayName =
    profile?.fullName?.trim() ||
    user?.username ||
    pick(lang, "Học viên", "Ученик");
  const primaryRole = (user?.roles || []).find((r) => r.code !== "student");
  const roleBadgeText = user?.isAdmin
    ? "ADMIN"
    : primaryRole
      ? roleName(primaryRole, lang).toUpperCase()
      : user
        ? pick(lang, "HỌC VIÊN", "УЧЕНИК")
        : pick(lang, "KHÁCH", "ГОСТЬ");
  const hasAdminArea = user?.isAdmin || adminSections(user).length > 0;
  const workspaceBrandHref = hasAdminArea ? landingPathFor(user) : "/portal";
  const workspaceRootLabel = user?.isAdmin
    ? pick(lang, "Quản trị", "Управление")
    : hasAdminArea
      ? pick(lang, "Cổng công tác", "Портал")
      : pick(lang, "Không gian học tập", "Учебный портал");
  const isStudyRoute =
    !!user &&
    ((user.isAdmin &&
      !pathname.startsWith("/admin") &&
      pathname !== "/profile" &&
      pathname !== "/notifications" &&
      pathname !== "/messages") ||
      (!canUseStudyRoutes(user) && isStudyPathname(pathname)));

  return (
    <div className="admin-layout-root">
      {drawerOpen && (
        <div
          className="admin-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`admin-sidebar${drawerOpen ? " open" : ""}${menu.mini ? " is-mini" : ""}`}
        aria-label={pick(
          lang,
          "Điều hướng quản trị",
          "Навигация администратора",
        )}
      >
        <MenuEdge menu={menu} lang={lang} />
        <div className="admin-sidebar-top">
          <Link
            className="admin-brand-link"
            href={workspaceBrandHref}
            aria-label={pick(lang, "Trang chủ quản trị Russo", "Russo Admin")}
          >
            <BrandLogo />
            <span className="admin-role-chip">{roleBadgeText}</span>
          </Link>
        </div>

        <MenuSearch
          query={menuQuery}
          onQuery={setMenuQuery}
          onSubmit={() => {
            const first = query && shownModules[0]?.operations[0];
            if (first?.url) openPage(first.url);
          }}
          mini={menu.mini}
          onUnfold={() => {
            setMenuQuery("");
            menu.save({ width: menu.width, mini: false });
          }}
          lang={lang}
        />

        <div className="admin-sidebar-scroll">
          <p className="admin-menu-none" role="status">
            {query &&
              !shownModules.length &&
              pick(
                lang,
                "Không tìm thấy chức năng phù hợp.",
                "Ничего не найдено.",
              )}
          </p>
          <Suspense fallback={null}>
            <AdminDynamicMenu
              modules={shownModules}
              pendingCount={pendingCount}
              chatUnread={chat?.unread || 0}
              onNavigate={openPage}
              lang={lang}
              theme={theme}
              mini={menu.mini}
              searching={!!query}
            />
          </Suspense>
        </div>

        {season && (
          <div className="admin-sidebar-season season-card" aria-hidden="true">
            <SeasonArt theme={theme} className="admin-sidebar-season-img" />
            <div className="admin-sidebar-season-text">
              <strong>{pick(lang, ...season.greeting)}</strong>
              <span>{pick(lang, ...season.mood)}</span>
            </div>
          </div>
        )}

        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-account">
            <Link
              href="/profile"
              className="admin-sidebar-user"
              title={pick(lang, "Xem hồ sơ cá nhân", "Открыть профиль")}
            >
              <UserAvatarBadge profile={profile} user={user} size="sm" />
              <span className="admin-sidebar-user-meta">
                <strong>{displayName}</strong>
                <small>
                  {pick(lang, "Thông tin cá nhân", "Личный профиль")}
                </small>
              </span>
            </Link>
            <button
              type="button"
              className="admin-sidebar-logout"
              disabled={busy}
              onClick={logout}
              title={pick(lang, "Đăng xuất", "Выйти")}
              aria-label={pick(lang, "Đăng xuất", "Выйти")}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main-shell">
        <header className="admin-topbar">
          <TopbarScene theme={theme} />
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-menu-btn"
              aria-label={pick(lang, "Mở menu quản trị", "Открыть меню")}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="admin-breadcrumb">
              <span>{workspaceRootLabel}</span>
              <span aria-hidden="true">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>
          <div className="admin-topbar-right">
            <HeaderCalendar />
            <LanguageSwitch compact />
            <ThemeSwitch compact />
            <MailMenu />
            <NotificationMenu />
            <UserMenu />
          </div>
        </header>

        <main className="admin-main-content" id="main" tabIndex={-1}>
          {isStudyRoute ? (
            <section className="admin-card admin-empty-state">
              <p>
                {pick(
                  lang,
                  "Đang chuyển về không gian làm việc…",
                  "Переходим в рабочую панель…",
                )}
              </p>
            </section>
          ) : (
            children
          )}
        </main>
      </div>

      {securityOpen && (
        <AccountSecurityDialog onClose={() => setSecurityOpen(false)} />
      )}
    </div>
  );
}
