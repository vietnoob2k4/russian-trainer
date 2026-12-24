import test from "node:test";
import assert from "node:assert/strict";
import { getSeedBlogDocuments } from "../src/lib/shared/blog-seed-catalog.js";
import {
  createBlogSearch,
  highlightParts,
  matchingPassage,
} from "../src/lib/shared/blog-search.js";

const posts = getSeedBlogDocuments();
const search = createBlogSearch(posts);
const slugs = (query) => search(query).posts.map((post) => post.slug);

test("the article about the topic comes first, however it is typed", () => {
  const case2 = "cach-2-tieng-nga-so-huu-phu-dinh-va-so-dem";
  for (const [query, slug] of [
    ["Cách 2", case2],
    ["cach 2", case2],
    ["dong tu chuyen dong", /^dong-tu-chuyen-dong/],
    ["kham benh", /^khi-di-kham-benh/],
    ["mua thuốc", /^khi-di-kham-benh/],
    ["nsv", /^phan-biet-the-dong-tu/],
    ["shadowng", /^ky-thuat-shadowing/],
    ["làm sao phân biệt в và на", /^cach-6/],
  ]) {
    const [first] = slugs(query);
    if (slug instanceof RegExp) assert.match(first || "", slug, query);
    else assert.equal(first, slug, query);
  }
});

test("Russian words match in other cases and in Latin letters", () => {
  assert.ok(slugs("падежей").includes("hieu-ban-chat-6-cach-trong-tieng-nga"));
  assert.deepEqual(new Set(slugs("spasibo")), new Set(slugs("спасибо")));
  assert.ok(slugs("spasibo").length);
});

test("typed accents and case numbers narrow the results", () => {
  const texts = (post) => JSON.stringify(post).toLowerCase().normalize("NFC");
  for (const post of search("tuổi").posts) assert.match(texts(post), /tuổi/);
  assert.ok(slugs("cách 2").length < slugs("cách").length);
});

test("says when no article has every word, and finds nothing for noise", () => {
  const near = search("metro xyzxyz");
  assert.equal(near.exact, false);
  assert.match(near.posts[0].slug, /metro/);
  assert.deepEqual(slugs("qwertyuiop"), []);
  assert.deepEqual(slugs("qwertyuiop và"), []);
  assert.equal(slugs("  ... ").length, posts.length);
  assert.deepEqual(createBlogSearch([])("metro").posts, []);
});

test("marks the words found and quotes the passage that has them", () => {
  const { terms } = search("cach 2");
  const parts = highlightParts("Biến cách: Cách 2, bài 2", terms);
  assert.equal(
    parts.map((part) => part.text).join(""),
    "Biến cách: Cách 2, bài 2",
  );
  assert.deepEqual(
    parts.filter((part) => part.hit).map((part) => part.text),
    ["cách", "Cách", "2"],
  );

  const milk = search("молоко");
  const post = milk.posts[0];
  const localized = { ...post, sections: post.sectionsVi };
  const passage = matchingPassage(localized, milk.terms, [post.titleVi]);
  assert.match(passage, /молок/i);
  assert.ok(passage.length < 170);
  assert.equal(matchingPassage(localized, milk.terms, ["молоко"]), "");
});
